import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";

/**
 * Paystack webhook receiver.
 *
 * Security model:
 *  - Every request is authenticated by verifying the `x-paystack-signature`
 *    HMAC-SHA512 of the RAW body using PAYSTACK_SECRET_KEY.
 *  - Every event is claimed exactly once (idempotency) before processing.
 *  - The purchased tier / billing cycle are NEVER read from Paystack
 *    metadata. They come from our own payment_transactions / subscriptions
 *    rows, which are the only source of truth.
 */

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

type PaystackEvent = {
  event?: string;
  data?: Record<string, any>;
};

export const Route = createFileRoute("/api/public/paystack/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secretKey = process.env["PAYSTACK_SECRET_KEY"];
        if (!secretKey) {
          console.error("PAYSTACK_SECRET_KEY is not configured.");
          return new Response("Not configured", { status: 500 });
        }

        const rawBody = await request.text();
        const signature = request.headers.get("x-paystack-signature") ?? "";
        const expected = createHmac("sha512", secretKey)
          .update(rawBody, "utf8")
          .digest("hex");

        if (!signature || !safeEqualHex(signature, expected)) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: PaystackEvent;
        try {
          payload = JSON.parse(rawBody) as PaystackEvent;
        } catch {
          return new Response("Invalid payload", { status: 400 });
        }

        const eventType = typeof payload.event === "string" ? payload.event : "unknown";
        const eventData = payload.data ?? {};
        const payloadHash = createHash("sha256").update(rawBody, "utf8").digest("hex");
        const eventKey = `${eventType}:${
          eventData["id"] ?? eventData["reference"] ?? payloadHash
        }`;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // --- Idempotency: only one worker may process a given event. ---
        const { data: claimed, error: claimError } = await supabaseAdmin.rpc(
          "claim_webhook_event",
          {
            _event_key: eventKey,
            _event_type: eventType,
            _payload_hash: payloadHash,
          } as any,
        );

        if (claimError) {
          console.error("Webhook claim failed:", claimError.message);
          // Ask Paystack to retry later.
          return new Response("Retry", { status: 500 });
        }

        if (claimed !== true) {
          // Already seen — acknowledge without reprocessing.
          return new Response("Duplicate", { status: 200 });
        }

        let outcome: "processed" | "ignored" | "failed" = "ignored";

        try {
          const customerCode: string | null =
            eventData["customer"]?.customer_code ?? null;
          const subscriptionCode: string | null =
            eventData["subscription_code"] ??
            eventData["subscription"]?.subscription_code ??
            null;

          if (eventType === "charge.success") {
            const reference: string | null = eventData["reference"] ?? null;

            // First: is this one of OUR checkout references?
            let handled = false;
            if (reference) {
              const { data: tx } = await supabaseAdmin
                .from("payment_transactions")
                .select("id, amount_kobo, currency, status")
                .eq("reference", reference)
                .maybeSingle();

              if (tx) {
                const amountMatches =
                  Number(eventData["amount"]) === Number(tx.amount_kobo);
                const currencyMatches =
                  String(eventData["currency"] ?? "NGN").toUpperCase() ===
                  String(tx.currency ?? "NGN").toUpperCase();

                if (!amountMatches || !currencyMatches) {
                  await supabaseAdmin
                    .from("payment_transactions")
                    .update({
                      status: "failed",
                      failure_reason: amountMatches
                        ? "currency_mismatch"
                        : "amount_mismatch",
                      processed_at: new Date().toISOString(),
                    })
                    .eq("id", tx.id);
                  outcome = "failed";
                  handled = true;
                } else {
                  const { error: applyError } = await supabaseAdmin.rpc(
                    "apply_successful_payment",
                    {
                      _reference: reference,
                      _paystack_transaction_id: eventData["id"]
                        ? String(eventData["id"])
                        : null,
                      _paystack_customer_code: customerCode,
                      _channel: eventData["channel"] ?? null,
                      _paid_at: eventData["paid_at"] ?? new Date().toISOString(),
                      _raw: eventData,
                    } as any,
                  );
                  if (applyError) throw new Error(applyError.message);
                  outcome = "processed";
                  handled = true;
                }
              }
            }

            // Otherwise it may be a recurring charge on an existing subscription.
            if (!handled) {
              const { data: renewed, error: renewError } = await supabaseAdmin.rpc(
                "apply_subscription_renewal",
                {
                  _customer_code: customerCode,
                  _subscription_code: subscriptionCode,
                  _reference: reference,
                  _amount_kobo: Number(eventData["amount"]) || 0,
                  _currency: eventData["currency"] ?? "NGN",
                  _channel: eventData["channel"] ?? null,
                  _paid_at: eventData["paid_at"] ?? new Date().toISOString(),
                  _raw: eventData,
                } as any,
              );
              if (renewError) throw new Error(renewError.message);
              outcome = renewed === true ? "processed" : "ignored";
            }
          } else if (
            eventType === "subscription.create" ||
            eventType === "subscription.not_renew" ||
            eventType === "subscription.disable" ||
            eventType === "invoice.payment_failed" ||
            eventType === "charge.failed"
          ) {
            const periodEnd =
              eventData["next_payment_date"] ??
              eventData["subscription"]?.next_payment_date ??
              null;

            const { data: applied, error: subError } = await supabaseAdmin.rpc(
              "handle_paystack_subscription_event",
              {
                _event_type: eventType,
                _customer_code: customerCode,
                _subscription_code: subscriptionCode,
                _email_token: eventData["email_token"] ?? null,
                _period_end: periodEnd,
              } as any,
            );
            if (subError) throw new Error(subError.message);
            outcome = applied === true ? "processed" : "ignored";
          } else {
            outcome = "ignored";
          }
        } catch (error) {
          console.error(`Webhook processing failed for ${eventType}:`, error);
          await supabaseAdmin.rpc("complete_webhook_event", {
            _event_key: eventKey,
            _status: "failed",
          } as any);
          // Non-2xx tells Paystack to retry.
          return new Response("Processing error", { status: 500 });
        }

        await supabaseAdmin.rpc("complete_webhook_event", {
          _event_key: eventKey,
          _status: outcome === "failed" ? "failed" : outcome,
        } as any);

        return new Response("ok", { status: 200 });
      },
    },
  },
});
