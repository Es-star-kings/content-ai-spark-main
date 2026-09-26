import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { withGenerationCredit } from "./generation-credit";
import { chatCompletion } from "./ai-gateway.server";
import { requireFeatureAccess } from "./entitlements";

const base = `You are ContentNaija AI, an expert Nigerian growth marketer and creative strategist. Give practical, conversion-focused creative direction for Nigerian businesses. Use Nigerian English naturally and light pidgin/local references only when appropriate. Never invent business facts. Return valid JSON when requested.`;

const VideoInput = z.object({
  product: z.string().min(2).max(500),
  offer: z.string().max(500).default(""),
  audience: z.string().min(2).max(500),
  platform: z.enum(["Instagram Reels", "TikTok", "Facebook", "WhatsApp Status"]).default("Instagram Reels"),
  duration: z.enum(["15 seconds", "30 seconds", "45 seconds", "60 seconds"]).default("30 seconds"),
  aspectRatio: z.enum(["9:16", "1:1", "16:9"]).default("9:16"),
  objective: z.enum(["Sales", "Leads", "Messages", "Website traffic", "Awareness"]).default("Sales"),
  tone: z.enum(["Friendly", "Professional", "Bold", "Premium", "Playful", "Natural Nigerian"]).default("Friendly"),
  keyBenefit: z.string().max(500).default(""),
  cta: z.string().max(200).default(""),
});

export const generateAIVideoAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => VideoInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireFeatureAccess({ supabase: context.supabase, userId: context.userId, feature: "ai_video_ads" });
    const profile = await context.supabase.from("profiles").select("business_name, industry, tone, target_audience, language").eq("id", context.userId).maybeSingle();
    const raw = await chatCompletion({
      messages: [
        { role: "system", content: `${base}\nYou are the AI Video Ads director. Build a production-ready short-form video ad plan, not a claim that an MP4 has been rendered. Use only supplied facts. Never invent price, discount, stock, delivery, results, testimonials, urgency or guarantees. Make every scene visually specific enough for a human editor or video-generation tool. Return JSON only:\n{\n "concept":"string", "hook":"string", "voiceover":"string", "scenes":[{"time":"string","visual":"string","voiceover":"string","onscreenText":"string","shot":"string","sfx":"string"}], "caption":"string", "cta":"string", "musicDirection":"string", "editingNotes":["string"], "assetChecklist":["string"], "productionNote":"string"}` },
        { role: "user", content: `Business context:\n${JSON.stringify(profile.data ?? {})}\nProduct/service: ${data.product}\nOffer: ${data.offer || "Not provided"}\nAudience: ${data.audience}\nPlatform: ${data.platform}\nDuration: ${data.duration}\nAspect ratio: ${data.aspectRatio}\nObjective: ${data.objective}\nTone: ${data.tone}\nKey benefit: ${data.keyBenefit || "Not provided"}\nCTA: ${data.cta || "Not provided"}` },
      ], temperature: 0.8, response_format: { type: "json_object" },
    });
    const result = parseJSON(raw);
    if (!Array.isArray(result.scenes) || result.scenes.length < 2 || !result.hook || !result.voiceover) throw new Error("AI returned an incomplete video plan. Please try again.");
    await context.supabase.from("generated_content").insert({ user_id: context.userId, generator_type: "ai_video_ads", brand_id: null, inputs: data, output: result });
    return { ...result, platform: data.platform, duration: data.duration, aspectRatio: data.aspectRatio, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

const StudioInput = z.object({
  product: z.string().min(2).max(500),
  audience: z.string().min(2).max(500),
  objective: z.enum(["Sales", "Leads", "Engagement", "Awareness", "Launch"]).default("Sales"),
  offer: z.string().max(500).default(""),
  brandTone: z.enum(["Friendly", "Professional", "Bold", "Premium", "Playful", "Natural Nigerian"]).default("Friendly"),
  format: z.enum(["Campaign Kit", "Social Post", "Carousel", "Story", "Flyer", "Product Creative"]).default("Campaign Kit"),
  keyBenefit: z.string().max(500).default(""),
});

export const generateCreativeStudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => StudioInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireFeatureAccess({ supabase: context.supabase, userId: context.userId, feature: "ai_creative_studio" });
    const profile = await context.supabase.from("profiles").select("business_name, industry, tone, target_audience, language").eq("id", context.userId).maybeSingle();
    const raw = await chatCompletion({
      messages: [
        { role: "system", content: `${base}\nYou are the AI Creative Studio. Create a cohesive creative package for the selected format. Use only supplied facts. Do not invent claims, prices, testimonials, results or brand assets. Return JSON only:\n{ "creativeConcept":"string", "creativeDirection":"string", "headline":"string", "primaryCopy":"string", "shortCopy":"string", "caption":"string", "cta":"string", "visualPrompt":"string", "layout":"string", "colorMood":"string", "assetList":["string"], "variants":[{"name":"string","hook":"string","copy":"string","visualAngle":"string"}], "usageNotes":["string"] }` },
        { role: "user", content: `Business context:\n${JSON.stringify(profile.data ?? {})}\nProduct/service: ${data.product}\nAudience: ${data.audience}\nObjective: ${data.objective}\nOffer: ${data.offer || "Not provided"}\nTone: ${data.brandTone}\nFormat: ${data.format}\nKey benefit: ${data.keyBenefit || "Not provided"}` },
      ], temperature: 0.82, response_format: { type: "json_object" },
    });
    const result = parseJSON(raw);
    if (!result.creativeConcept || !result.primaryCopy || !result.visualPrompt) throw new Error("AI returned an incomplete creative package. Please try again.");
    await context.supabase.from("generated_content").insert({ user_id: context.userId, generator_type: "ai_creative_studio", brand_id: null, inputs: data, output: result });
    return { ...result, format: data.format, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

function parseJSON(raw: string): any {
  try { return JSON.parse(raw); } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("AI returned an invalid response. Please try again.");
    return JSON.parse(match[0]);
  }
}
