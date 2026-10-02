import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { initializePaystackPayment } from "@/lib/generators.functions";
import { marketingPlans } from "@/lib/marketing-plans";
import { toast } from "sonner";

const searchSchema = z.object({
  plan: z.enum(["pro", "agency"]).default("pro"),
  billing: z.enum(["monthly", "yearly"]).default("monthly"),
});

export const Route = createFileRoute("/checkout")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Secure Checkout — ContentNaija AI" },
      {
        name: "description",
        content: "Complete your ContentNaija AI subscription securely with Paystack.",
      },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const navigate = useNavigate();
  const { plan: selectedTier, billing: billingCycle } = Route.useSearch();
  const startPayment = useServerFn(initializePaystackPayment);
  const [loading, setLoading] = useState(false);

  const selectedPlan = useMemo(
    () => marketingPlans.find((item) => item.tier === selectedTier) ?? marketingPlans[1],
    [selectedTier],
  );

  const price = billingCycle === "yearly" ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice;
  const period = billingCycle === "yearly" ? "/year" : "/month";
  const monthlyEquivalent = selectedTier === "pro" ? "₦8,250/month equivalent" : "₦24,917/month equivalent";
  const yearlySavings = selectedTier === "pro" ? "Save ₦19,800/year" : "Save ₦59,800/year";

  const handleContinue = async () => {
    const { data } = await supabase.auth.getSession();

    if (!data.session) {
      toast.info("Please sign in to continue to checkout.");
      navigate({ to: "/auth", search: { mode: "login" } });
      return;
    }

    try {
      setLoading(true);
      const result = await startPayment({
        data: {
          tier: selectedTier,
          billingCycle,
        },
      });

      if (!result.authorizationUrl) {
        throw new Error("We could not start your payment. Please try again.");
      }

      window.location.assign(result.authorizationUrl);
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof Error ? error.message : "We could not start your payment. Please try again.",
      );
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 opacity-80 dark:opacity-35">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,hsl(var(--primary)/.16),transparent_30%),radial-gradient(circle_at_80%_10%,hsl(var(--primary)/.10),transparent_25%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.35)_1px,transparent_1px)] bg-[size:32px_32px]" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between border-b border-border/60 pb-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-primary shadow-elegant">
              <Sparkles className="h-5 w-5 text-primary-foreground" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              ContentNaija<span className="text-primary"> AI</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Secure checkout
          </div>
        </header>

        <div className="mx-auto max-w-5xl py-10 sm:py-14">
          <div className="mb-10 text-center sm:mb-12">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <LockKeyhole className="h-3.5 w-3.5" />
              Your payment is handled securely by Paystack
            </div>
            <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-5xl">
              Complete your upgrade
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
              Review your ContentNaija plan below, then continue to Paystack to choose your payment method.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.08fr_.92fr]">
            <section className="rounded-3xl border border-border/70 bg-card/85 p-5 shadow-card backdrop-blur-xl sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Selected plan</p>
                  <div className="mt-2 flex items-center gap-3">
                    <h2 className="text-2xl font-bold sm:text-3xl">{selectedPlan.name}</h2>
                    {selectedPlan.highlight && (
                      <span className="rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{selectedPlan.tag}</p>
                </div>
                <Link
                  to="/pricing"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium transition hover:bg-accent"
                >
                  Change plan <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-4 py-6 sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-background/70 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Billing</p>
                  <p className="mt-2 font-semibold">{billingCycle === "yearly" ? "Yearly" : "Monthly"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {billingCycle === "yearly" ? monthlyEquivalent : "Renews monthly"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-background/70 p-4">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Today's payment</p>
                  <p className="mt-2 text-xl font-bold">{price}<span className="ml-1 text-xs font-normal text-muted-foreground">{period}</span></p>
                  {billingCycle === "yearly" && (
                    <p className="mt-1 text-xs font-medium text-primary">{yearlySavings}</p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-accent/60 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-semibold">What you'll unlock</p>
                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                      {selectedPlan.features.slice(0, 8).map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            <aside className="lg:sticky lg:top-6 lg:self-start">
              <div className="overflow-hidden rounded-3xl border border-primary/20 bg-card shadow-card">
                <div className="bg-gradient-primary p-5 text-primary-foreground sm:p-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium opacity-80">Order summary</p>
                      <h2 className="mt-1 text-xl font-bold">ContentNaija {selectedPlan.name}</h2>
                    </div>
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white/15">
                      <Sparkles className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="space-y-4 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Plan</span>
                      <span className="font-medium">{selectedPlan.name}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-muted-foreground">Billing</span>
                      <span className="font-medium">{billingCycle === "yearly" ? "Yearly" : "Monthly"}</span>
                    </div>
                    <div className="h-px bg-border" />
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground">Total today</p>
                        <p className="mt-1 text-3xl font-bold tracking-tight">{price}</p>
                      </div>
                      <span className="pb-1 text-xs text-muted-foreground">NGN</span>
                    </div>
                  </div>

                  <Button
                    size="lg"
                    className="mt-6 h-12 w-full bg-gradient-primary text-primary-foreground shadow-elegant hover:opacity-95"
                    onClick={handleContinue}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Preparing secure payment…
                      </>
                    ) : (
                      <>
                        Continue to secure payment
                        <ArrowLeft className="h-4 w-4 rotate-180" />
                      </>
                    )}
                  </Button>

                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-border bg-background/60 p-3.5">
                    <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p className="text-xs leading-5 text-muted-foreground">
                      You'll be redirected to Paystack's secure payment screen to complete the transaction. ContentNaija does not handle your card details.
                    </p>
                  </div>

                  <Link to="/pricing" className="mt-5 inline-flex w-full items-center justify-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" />
                    Return to pricing
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </main>
  );
}
