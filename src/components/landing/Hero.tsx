import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Zap, Bot, MessageCircle, BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function Hero() {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden bg-gradient-hero">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.35)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)] dark:opacity-35" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl animate-pulse" />
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-medium text-primary backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> {t("hero.badge")}
          </div>
          <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl lg:text-7xl">Create. Market. <span className="bg-gradient-primary bg-clip-text text-transparent">Grow.</span></h1>
          <p className="mx-auto mt-6 max-w-3xl text-lg leading-relaxed text-muted-foreground sm:text-xl">ContentNaija AI is the Nigerian marketing workspace for creating content, running campaigns, handling customer conversations and making smarter growth decisions.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/auth" search={{ mode: "register" }}><Button size="lg" className="h-12 bg-gradient-primary px-7 text-base text-primary-foreground shadow-elegant transition hover:-translate-y-0.5 hover:opacity-95">Start creating free <ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
            <a href="#features"><Button size="lg" variant="outline" className="h-12 px-7 text-base">Explore the toolkit</Button></a>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1.5"><Zap className="h-4 w-4 text-primary" /> 20 free generations / month</span><span>•</span><span>No card required</span><span>•</span><span>Built for Nigerian businesses</span></div>
        </div>

        <div className="relative mx-auto mt-16 max-w-5xl">
          <div className="absolute -inset-x-8 -inset-y-8 -z-10 rounded-[3rem] bg-primary/20 blur-3xl" />
          <div className="overflow-hidden rounded-3xl border border-border/80 bg-card/90 shadow-elegant backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3"><div className="flex gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-yellow-400" /><span className="h-2.5 w-2.5 rounded-full bg-green-400" /></div><span className="text-xs text-muted-foreground">contentnaija.ai / workspace</span><span className="h-5 w-16 rounded-full bg-muted" /></div>
            <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-7">
              <div className="rounded-2xl border border-border bg-muted/40 p-4 transition hover:-translate-y-1"><Bot className="h-5 w-5 text-primary" /><p className="mt-4 text-sm font-semibold">AI Marketing Assistant</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Turn a goal into a practical campaign plan.</p></div>
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 transition hover:-translate-y-1"><MessageCircle className="h-5 w-5 text-primary" /><p className="mt-4 text-sm font-semibold">WhatsApp Sales Copilot</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Replies, objections and next sales actions.</p></div>
              <div className="rounded-2xl border border-border bg-muted/40 p-4 transition hover:-translate-y-1"><BarChart3 className="h-5 w-5 text-primary" /><p className="mt-4 text-sm font-semibold">Growth Intelligence</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Predict, test and improve your campaigns.</p></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
