import {
  Instagram, MessageCircle, Calendar, Palette, Sparkles, BarChart3,
  Megaphone, Video, Bot, LineChart, Search, FlaskConical, ImageIcon, Users,
} from "lucide-react";

const features = [
  { icon: Instagram, title: "Instagram Captions", desc: "Multiple variations with Nigerian context, hooks, hashtags and CTAs — ready to post.", tier: "Free" },
  { icon: MessageCircle, title: "WhatsApp Marketing Suite", desc: "Broadcasts, Status, follow-ups, promos and holiday campaigns for customer conversations.", tier: "Free + Pro" },
  { icon: Calendar, title: "Content Calendars", desc: "Build structured 30-day content plans with daily ideas, captions and posting direction.", tier: "Pro" },
  { icon: Palette, title: "Flyer Copy", desc: "Headlines, offer text, supporting copy and CTAs ready to drop into your design workflow.", tier: "Pro" },
  { icon: ImageIcon, title: "AI Image Generator", desc: "Generate marketing visuals from your brief inside the same content workflow.", tier: "Pro" },
  { icon: Megaphone, title: "AI Ad Generator", desc: "Turn a product, audience and offer into ad hooks, primary copy, headlines and CTAs.", tier: "Pro" },
  { icon: Video, title: "AI Video Ads", desc: "Create short-form video concepts, scenes, voiceover direction and production notes.", tier: "Pro" },
  { icon: Palette, title: "AI Creative Studio", desc: "Create a cohesive campaign package with creative direction, copy, visual prompts and variants.", tier: "Pro" },
  { icon: Bot, title: "AI Marketing Assistant", desc: "Go from a business goal to a practical marketing plan, campaign ideas and next actions.", tier: "Pro" },
  { icon: MessageCircle, title: "WhatsApp Sales Copilot", desc: "Get customer replies, objection handling and useful next-step suggestions for sales chats.", tier: "Pro" },
  { icon: LineChart, title: "Growth Intelligence", desc: "Use Performance Predictor, Competitor Analyzer, Trend Radar and A/B Testing to plan smarter.", tier: "Pro" },
  { icon: Sparkles, title: "Brand Brain", desc: "Keep your business context, audience, tone and brand identity consistent across generations.", tier: "All plans" },
  { icon: Calendar, title: "Scheduling & Shareable Links", desc: "Organize generated content, schedule campaigns and share outputs with clients or collaborators.", tier: "Pro + Agency" },
  { icon: BarChart3, title: "Analytics", desc: "Track your content activity and understand the output your marketing workspace is producing.", tier: "Agency" },
  { icon: Users, title: "Team Workspaces", desc: "Bring collaborators into shared brand workflows with seats and multi-brand organization.", tier: "Agency" },
  { icon: FlaskConical, title: "Nigerian-first AI", desc: "Built around Nigerian English, local context and practical marketing workflows — not generic copy.", tier: "All plans" },
];

export function Features() {
  return (
    <section id="features" className="relative overflow-hidden border-t border-border py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/.35)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/.35)_1px,transparent_1px)] bg-[size:32px_32px] opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)] dark:opacity-25" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">The full ContentNaija toolkit</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">One workspace. From idea to campaign.</h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">The product has grown beyond captions. Create content, build campaigns, handle customer conversations and make data-informed marketing decisions in one place.</p>
        </div>

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="group relative overflow-hidden rounded-2xl border border-border bg-card/85 p-5 shadow-card backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-elegant">
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/5 blur-3xl transition group-hover:bg-primary/10" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground transition duration-300 group-hover:bg-gradient-primary group-hover:text-primary-foreground">
                  <f.icon className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-border bg-muted/60 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{f.tier}</span>
              </div>
              <h3 className="relative mt-5 text-base font-semibold">{f.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
