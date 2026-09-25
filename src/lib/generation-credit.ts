import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type GenerationCredit = {
  tier: string | null;
  used: number;
  quota: number | null;
};

export const withGenerationCredit = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase, userId } = context as {
      supabase: any;
      userId: string;
    };

    const operationKey = `gen:${userId}:${crypto.randomUUID()}`;

    const { data, error } = await supabase.rpc("consume_generation_credit", {
      _user_id: userId,
    });

    if (error) {
      if (
        error.message?.includes("quota_exceeded") ||
        error.code === "P0001"
      ) {
        throw new Error(
          "Monthly generation limit reached. Upgrade your plan to continue.",
        );
      }

      console.error("Failed to consume generation credit:", error);
      throw new Error(
        "Unable to check your generation limit. Please try again.",
      );
    }

    const row = Array.isArray(data) ? data[0] : data;

    const credit: GenerationCredit = {
      tier: row?.tier ?? null,
      used: row?.used ?? 0,
      quota: row?.quota ?? null,
    };

    try {
      return await next({
        context: {
          credit,
          generationOperationKey: operationKey,
        },
      });
    } catch (err) {
      try {
        const { error: refundError } = await supabase.rpc(
          "refund_generation_credit",
          {
            _user_id: userId,
            _operation_key: operationKey,
          },
        );

        if (refundError) {
          console.error(
            "Credit refund failed:",
            refundError,
          );
        }
      } catch (refundError) {
        console.error("Credit refund failed:", refundError);
      }

      throw err;
    }
  });