import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Check, Crown, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { marketingPlans } from "@/lib/marketing-plans";

export function Pricing() {
  const { t } = useI18n();
  return (
    <section id="pricing" className="relative overflow-hidden border-t border-border bg-muted/20 py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.35)_1px,transparent_1px)] bg-[size:32px_32px] opacity-45 dark:opacity-20" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">{t("pricing.eyebrow")}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">The tools you need, at the stage you need them.</h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">Start free. Upgrade for the full marketing workspace, then add team capacity when your operation grows.</p>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {marketingPlans.map((p) => (
            <article key={p.name} className={`relative flex h-full flex-col overflow-hidden rounded-3xl border bg-card/90 p-6 shadow-card backdrop-blur transition duration-300 hover:-translate-y-1 sm:p-7 ${p.highlight ? "border-primary/60 shadow-elegant" : "border-border"}`}>
              {p.highlight && <span className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-foreground"><Crown className="h-3 w-3" /> Popular</span>}
              <div className="flex items-center gap-2"><h3 className="text-xl font-bold">{p.name}</h3>{p.highlight && <Sparkles className="h-4 w-4 text-primary" />}</div>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-primary">{p.tag}</p>
              <p className="mt-4 min-h-10 text-sm leading-relaxed text-muted-foreground">{p.description}</p>
              <div className="mt-5 flex items-end gap-1"><span className="text-4xl font-black">{p.monthlyPrice}</span><span className="pb-1 text-sm text-muted-foreground">{p.period}</span></div>
              <div className="mt-5 rounded-2xl border border-border bg-muted/30 p-4">
                {p.highlights.map((f) => <div key={f} className="flex items-start gap-2 py-1 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{f}</span></div>)}
              </div>
              <ul className="mt-5 flex-1 space-y-2.5 text-sm text-muted-foreground">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{f}</span></li>)}
              </ul>
              <Link to="/auth" search={{ mode: "register" }} className="mt-7 block"><Button className={`h-11 w-full ${p.highlight ? "bg-gradient-primary text-primary-foreground shadow-elegant" : ""}`} variant={p.highlight ? "default" : "outline"}>{p.ctaLabel}</Button></Link>
            </article>
          ))}
        </div>
        <p className="mx-auto mt-7 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">Annual billing is available on the full pricing page. AI Image Generator is included in Pro as a product feature; availability depends on the current rollout.</p>
      </div>
    </section>
  );
}
