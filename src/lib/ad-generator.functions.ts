import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { withGenerationCredit } from "./generation-credit";
import { chatCompletion } from "./ai-gateway.server";
import { requireFeatureAccess } from "./entitlements";

const base = `You are ContentNaija AI, an expert Nigerian growth marketer. Give practical, conversion-focused advice for Nigerian businesses. Use Nigerian English naturally and light pidgin/local references only when appropriate. Never invent business data. Return valid JSON when requested.`;

const AIAdGeneratorInput = z.object({
  product: z.string().min(2).max(500),
  offer: z.string().max(500).default(""),
  platform: z.enum(["Instagram / Facebook", "Google Search", "WhatsApp", "TikTok"]).default("Instagram / Facebook"),
  objective: z.enum(["Sales", "Leads", "Website traffic", "Messages", "Brand awareness"]).default("Sales"),
  audience: z.string().min(2).max(500),
  tone: z.enum(["Friendly", "Professional", "Bold", "Premium", "Urgent", "Playful", "Natural Nigerian"]).default("Friendly"),
  keyBenefit: z.string().max(500).default(""),
  callToAction: z.string().max(200).default(""),
});

export const generateAIAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => AIAdGeneratorInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireFeatureAccess({
      supabase: context.supabase,
      userId: context.userId,
      feature: "ai_ad_generator",
    });

    const profile = await context.supabase
      .from("profiles")
      .select("business_name, industry, tone, target_audience, language")
      .eq("id", context.userId)
      .maybeSingle();

    const raw = await chatCompletion({
      messages: [
        {
          role: "system",
          content: `${base}
You are ContentNaija AI's AI Ad Generator. Create truthful, conversion-focused advertising copy for the selected platform.

Rules:
- Use only facts supplied by the seller and business context.
- Never invent prices, discounts, stock, guarantees, locations, delivery times, testimonials, awards, results or scarcity.
- If an offer or CTA is missing, do not invent one.
- Adapt the structure to the platform:
  - Instagram / Facebook: primary text, hook, headline and CTA.
  - Google Search: 3 headlines, 2 descriptions and a concise CTA.
  - WhatsApp: short conversational ad message plus hook and CTA.
  - TikTok: spoken hook, short script and on-screen text.
- Use Nigerian English naturally. Use light pidgin only when the selected tone calls for it.
- Produce three distinct ad angles for testing.
- Include a concise visual creative direction; do not claim an image was generated.
- Return JSON only:
{
  "platform": "string",
  "objective": "string",
  "angleSummary": "string",
  "variants": [
    {
      "angle": "string",
      "hook": "string",
      "primaryText": "string",
      "headline": "string",
      "description": "string",
      "cta": "string",
      "creativeDirection": "string"
    }
  ],
  "complianceNotes": ["string"]
}`,
        },
        {
          role: "user",
          content: `Business context:
${JSON.stringify(profile.data ?? {})}

Product / service:
${data.product}

Offer:
${data.offer || "Not provided"}

Platform:
${data.platform}

Campaign objective:
${data.objective}

Target audience:
${data.audience}

Key benefit:
${data.keyBenefit || "Not provided"}

Preferred tone:
${data.tone}

Seller-provided CTA:
${data.callToAction || "Not provided"}`,
        },
      ],
      temperature: 0.8,
      response_format: { type: "json_object" },
    });

    let result: any;
    try {
      result = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("AI returned an invalid ad response. Please try again.");
      result = JSON.parse(match[0]);
    }

    if (!Array.isArray(result.variants) || result.variants.length < 3) {
      throw new Error("AI returned incomplete ad variants. Please try again.");
    }

    try {
      await context.supabase.from("generated_content").insert({
        user_id: context.userId,
        generator_type: "ai_ad_generator",
        brand_id: null,
        inputs: data,
        output: result,
      });
    } catch (error) {
      console.error("Failed to save AI Ad Generator result:", error);
    }

    return {
      ...result,
      remaining: context.credit.quota === null
        ? null
        : Math.max(0, context.credit.quota - context.credit.used),
    };
  });
