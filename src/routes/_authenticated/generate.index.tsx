import { createFileRoute, Link } from "@tanstack/react-router";
import { Instagram, MessageCircle, FileImage, CalendarDays, ArrowRight, ImageIcon, Rocket, Lock, Megaphone, RefreshCw, Clapperboard, Palette, MousePointerClick, Radar, UsersRound, WandSparkles } from "lucide-react";
import { useSubscriptionTier } from "@/components/FeatureGate";
import { canAccessFeature, getRequiredTierForFeature } from "@/lib/entitlements";


export const Route = createFileRoute("/_authenticated/generate/")({
  head: () => ({ meta: [{ title: "Generators — ContentNaija AI" }] }),
  component: GenerateHub,
});

const tools = [
  { to: "/generate/instagram", title: "Instagram Caption", desc: "High-converting captions with Naija-flavoured hashtags.", icon: Instagram },
  { to: "/whatsapp/sales-copilot", title: "WhatsApp Sales Copilot", desc: "Turn customer chats into replies, objection handling and next sales actions.", icon: MessageCircle, highlight: true, feature: "whatsapp_sales_copilot" },
  { to: "/whatsapp", title: "WhatsApp Marketing Suite", desc: "Broadcasts, Status, follow-ups, promos & holiday campaigns.", icon: MessageCircle, highlight: true },
  { to: "/generate/whatsapp", title: "WhatsApp Campaign (classic)", desc: "The original 3-angle campaign writer.", icon: MessageCircle },
  { to: "/generate/flyer", title: "Flyer Copy", desc: "Headline, bullets and CTA copy ready for your designer.", icon: FileImage },
  { to: "/generate/calendar", title: "Content Calendar", desc: "Plan a full week of posts in under 60 seconds.", icon: CalendarDays },
  { to: "/generate/image", title: "AI Image", desc: "Product, flyer & social images.", icon: ImageIcon, comingSoon: true },
  { to: "/ad-generator", title: "AI Ad Generator", desc: "Create platform-ready ad copy, hooks, headlines and creative direction.", icon: WandSparkles, highlight: true, feature: "ai_ad_generator" },
  { to: "/video-ads", title: "AI Video Ads", desc: "Build short-form video concepts, storyboards, voiceovers and edit plans.", icon: Clapperboard, highlight: true, feature: "ai_video_ads" },
  { to: "/creative-studio", title: "AI Creative Studio", desc: "Turn one brief into coordinated campaign copy, visual direction and creative angles.", icon: Palette, highlight: true, feature: "ai_creative_studio" },
  { to: "/assistant", title: "AI Marketing Assistant", desc: "Tell ContentNaija your goal and get a complete marketing plan.", icon: Megaphone, highlight: true, feature: "marketing_assistant" },
  { to: "/performance", title: "Performance Predictor", desc: "Improve content before you publish with AI heuristics.", icon: MousePointerClick, feature: "performance_predictor" },
  { to: "/competitors", title: "Competitor Analyzer", desc: "Turn public competitor examples into opportunities.", icon: UsersRound, feature: "competitor_analyzer" },
  { to: "/trends", title: "Trend Radar", desc: "Find trend angles worth testing for your niche.", icon: Radar, feature: "trend_radar" },
  { to: "/ab-testing", title: "A/B Testing", desc: "Compare variants and build measurable experiments.", icon: RefreshCw, feature: "ab_testing" },
] as const;

function GenerateHub() {
  const tier = useSubscriptionTier();

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold sm:text-3xl">What do you want to create?</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pick a generator to get started.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {tools.map((t) => (
          <Link
            key={t.to}
            to={t.to}
            className="group relative rounded-2xl border border-border bg-card p-6 shadow-card transition hover:border-primary/40 hover:shadow-elegant"
          >
            {"comingSoon" in t && t.comingSoon && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-gradient-primary px-2 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">
                <Rocket className="h-3 w-3" /> Soon
              </span>
            )}
            {/* Show small lock badge for premium items */}
            {(() => {
              const featureMap: Record<string, string | null> = {
                "/generate/flyer": "flyer_copy",
                "/generate/calendar": "content_calendar",
                "/generate/image": "image_generation",
                "/generate/instagram": null,
                "/generate/whatsapp": null,
                "/ad-generator": "ai_ad_generator",
                "/video-ads": "ai_video_ads",
                "/creative-studio": "ai_creative_studio",
                "/whatsapp/sales-copilot": "whatsapp_sales_copilot",
                "/assistant": "marketing_assistant",
                "/performance": "performance_predictor",
                "/competitors": "competitor_analyzer",
                "/trends": "trend_radar",
                "/ab-testing": "ab_testing",
              };
              const feature = featureMap[t.to];
              if (!feature) return null;
              const allowed = canAccessFeature(tier, feature as any);
              if (allowed) return null;
              const req = getRequiredTierForFeature(feature as any);
              const label = req === "agency" ? "Agency" : "Pro";
              return (
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-700"><Lock className="h-3 w-3" /> {label}</span>
              );
            })()}
            {"highlight" in t && t.highlight && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
                New
              </span>
            )}
            <div className="flex items-start justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-primary text-primary-foreground">
                <t.icon className="h-5 w-5" />
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
            <h2 className="mt-4 text-lg font-semibold">{t.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
