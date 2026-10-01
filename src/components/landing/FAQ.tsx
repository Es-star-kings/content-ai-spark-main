import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqs = [
  { q: "What is ContentNaija AI now?", a: "It is a Nigerian-focused marketing workspace. You can create social captions, WhatsApp campaigns, flyers and content calendars, then use premium tools for ads, video planning, creative packages, sales conversations and growth intelligence." },
  { q: "What is included in the Free plan?", a: "Free includes 20 generations per month, Instagram captions, WhatsApp broadcasts, one brand kit, history and basic exports." },
  { q: "What does Pro unlock?", a: "Pro adds flyer copy, content calendars, image generation, the wider WhatsApp suite, scheduling, shareable links, AI ads, AI video ads, Creative Studio, Marketing Assistant, Sales Copilot, Performance Predictor, Competitor Analyzer, Trend Radar, A/B Testing, up to three brand kits and Priority AI." },
  { q: "What does Agency add?", a: "Agency includes everything in Pro plus unlimited generations, unlimited brand kits, team workspaces and seats, client sharing, advanced analytics and priority support." },
  { q: "Is the AI Nigerian-focused?", a: "Yes. ContentNaija is designed around Nigerian English, local context and practical marketing workflows, with Pidgin or local references used when they fit the requested audience and tone." },
  { q: "Can I use it for WhatsApp sales conversations?", a: "Yes. Pro includes WhatsApp Sales Copilot for drafting customer replies, handling objections and suggesting useful next actions." },
  { q: "Can teams and agencies use it?", a: "Yes. The Agency tier includes team workspaces and seats, multi-brand organization, client sharing and advanced analytics." },
  { q: "Can I cancel my paid subscription?", a: "Subscription management is available from your account. Your current plan and billing cycle are shown in the app so you can manage your subscription without contacting support." },
];

export function FAQ() {
  return (
    <section id="faq" className="relative overflow-hidden border-t border-border py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.3)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.3)_1px,transparent_1px)] bg-[size:32px_32px] opacity-30 dark:opacity-15" />
      <div className="relative mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center"><p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">FAQ</p><h2 className="mt-3 text-3xl font-bold sm:text-4xl">Questions, answered.</h2><p className="mt-4 text-muted-foreground">A clearer picture of what you can actually do inside ContentNaija AI.</p></div>
        <Accordion type="single" collapsible className="mt-10 rounded-2xl border border-border bg-card/75 px-5 shadow-card backdrop-blur">
          {faqs.map((f, i) => <AccordionItem key={i} value={`item-${i}`}><AccordionTrigger className="text-left">{f.q}</AccordionTrigger><AccordionContent className="leading-relaxed text-muted-foreground">{f.a}</AccordionContent></AccordionItem>)}
        </Accordion>
      </div>
    </section>
  );
}
