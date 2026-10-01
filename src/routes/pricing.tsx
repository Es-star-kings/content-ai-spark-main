import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MarketingShell, CtaStrip } from "@/components/marketing/MarketingShell";
import { Button } from "@/components/ui/button";
import { initializePaystackPayment } from "@/lib/generators.functions";
import { supabase } from "@/integrations/supabase/client";
import { Check, Sparkles, Crown } from "lucide-react";
import { marketingPlans } from "@/lib/marketing-plans";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — ContentNaija AI" },
      { name: "description", content: "Simple pricing for Nigerian businesses. Start free, then unlock the full ContentNaija marketing workspace." },
      { property: "og:title", content: "Pricing — ContentNaija AI" },
      { property: "og:description", content: "Simple, naira-friendly plans for Nigerian small businesses and agencies." },
      { property: "og:url", content: "https://contentnaija-ai-spark.vercel.app/pricing" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://contentnaija-ai-spark.vercel.app/pricing" }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Product",
        name: "ContentNaija AI",
        description: "AI marketing workspace for Nigerian small businesses and agencies.",
        offers: [
          { "@type": "Offer", name: "Free", price: "0", priceCurrency: "NGN" },
          { "@type": "Offer", name: "Pro", price: "9900", priceCurrency: "NGN" },
          { "@type": "Offer", name: "Agency", price: "29900", priceCurrency: "NGN" },
        ],
      }),
    }],
  }),
  component: PricingPage,
});

function PricingPage() {
  const navigate = useNavigate();
  const startCheckout = useServerFn(initializePaystackPayment);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [checkingOut, setCheckingOut] = useState<string | null>(null);

  const handleUpgrade = async (tier: "pro" | "agency") => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate({ to: "/auth", search: { mode: "register" } });
      return;
    }

    try {
      setCheckingOut(tier);
      const result = await startCheckout({ data: { tier, billingCycle } });
      if (result.authorizationUrl) {
        window.location.assign(result.authorizationUrl);
      }
    } catch (error) {
      console.error(error);
      alert(error instanceof Error ? error.message : "Unable to start payment.");
    } finally {
      setCheckingOut(null);
    }
  };

  return (
    <MarketingShell>
      <section className="relative overflow-hidden border-b border-border bg-gradient-hero px-4 pt-16 pb-10 sm:px-6 sm:pt-24">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.35)_1px,transparent_1px)] bg-[size:32px_32px] opacity-45 dark:opacity-20" />
        <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" /> Naira-friendly pricing
          </span>
          <h1 className="mt-4 text-3xl font-bold sm:text-5xl">Pricing that fits Nigerian businesses</h1>
          <p className="mt-4 text-muted-foreground">Start free. Upgrade when you need more creation power, growth intelligence and workflow capacity.</p>
        </div>

        <div className="mt-8 flex justify-center">
          <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-card">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${billingCycle === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${billingCycle === "yearly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Yearly
            </button>
          </div>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {marketingPlans.map((p) => (
            <div key={p.name} className={`rounded-2xl border p-6 shadow-card ${p.highlight ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
              {p.highlight && <span className="mb-3 inline-block rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">Most popular</span>}
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="text-xs text-muted-foreground">{p.tag}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-bold">{billingCycle === "yearly" ? p.yearlyPrice : p.monthlyPrice}</span>
                <span className="text-sm text-muted-foreground">{billingCycle === "yearly" ? "/year" : p.period}</span>
              </div>
              <div className="mt-6">
                {p.tier === "free" ? (
                  <Link to="/auth" search={{ mode: "register" }} className="block">
                    <Button className={`w-full ${p.highlight ? "bg-gradient-primary text-primary-foreground" : ""}`} variant={p.highlight ? "default" : "outline"}>
                      {p.ctaLabel}
                    </Button>
                  </Link>
                ) : (
                  <Button
                    className={`w-full ${p.highlight ? "bg-gradient-primary text-primary-foreground" : ""}`}
                    variant={p.highlight ? "default" : "outline"}
                    onClick={() => handleUpgrade(p.tier as "pro" | "agency")}
                    disabled={checkingOut !== null}
                  >
                    {checkingOut === p.tier ? "Preparing checkout…" : p.ctaLabel}
                  </Button>
                )}
              </div>
              <ul className="mt-6 space-y-2 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-8 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
          <p>Prices are in NGN. Annual billing: Pro ₦99,000/year and Agency ₦299,000/year.</p>
          <p className="mt-2">The feature list above mirrors the current app entitlements. Availability of individual AI capabilities can change during rollout.</p>
        </div>
      </div>
      </section>
      <section className="border-b border-border py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card/80 p-5 shadow-card"><p className="text-xs font-bold uppercase tracking-wider text-primary">Free</p><p className="mt-2 font-semibold">Create your first content</p><p className="mt-1 text-sm text-muted-foreground">20 monthly generations plus core Instagram and WhatsApp tools.</p></div>
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5 shadow-card"><p className="text-xs font-bold uppercase tracking-wider text-primary">Pro</p><p className="mt-2 font-semibold">Run the full marketing workflow</p><p className="mt-1 text-sm text-muted-foreground">Creation, ads, customer conversations, growth intelligence and scheduling.</p></div>
            <div className="rounded-2xl border border-border bg-card/80 p-5 shadow-card"><p className="text-xs font-bold uppercase tracking-wider text-primary">Agency</p><p className="mt-2 font-semibold">Operate as a team</p><p className="mt-1 text-sm text-muted-foreground">Unlimited generation, multi-brand workspaces, client sharing and advanced analytics.</p></div>
          </div>
        </div>
      </section>
      <CtaStrip />
    </MarketingShell>
  );
}
