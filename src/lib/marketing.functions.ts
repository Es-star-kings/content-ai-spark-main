import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { withGenerationCredit } from "./generation-credit";
import { chatCompletion } from "./ai-gateway.server";
import { requireFeatureAccess } from "./entitlements";

const base = `You are ContentNaija AI, an expert Nigerian growth marketer. Give practical, conversion-focused advice for Nigerian businesses. Use Nigerian English naturally and light pidgin/local references only when appropriate. Never invent business data. Return valid JSON when requested.`;

async function runAI(context: any, feature: any, system: string, user: string) {
  await requireFeatureAccess({ supabase: context.supabase, userId: context.userId, feature });
  const raw = await chatCompletion({
    messages: [{ role: "system", content: `${base}\n${system}` }, { role: "user", content: user }],
    temperature: 0.75,
    response_format: { type: "json_object" },
  });
  try { return JSON.parse(raw); } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("AI returned an invalid response. Please try again.");
    return JSON.parse(match[0]);
  }
}

const ContentInput = z.object({ content: z.string().min(20).max(8000), goal: z.string().max(300).default("Get more engagement and conversions") });

export const predictPerformance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => ContentInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await runAI(context, "performance_predictor", `Analyze the supplied marketing content using a heuristic framework, not real historical platform data. Return {score:number, verdict:string, dimensions:[{name:string,score:number,reason:string}], strengths:string[], improvements:string[], revised_content:string}. Scores must be 0-100 and clearly be estimates.`, `Goal: ${data.goal}\nContent:\n${data.content}`);
    return { ...result, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

const CompetitorInput = z.object({ industry: z.string().min(2).max(120), competitor: z.string().min(2).max(120), content: z.string().min(20).max(8000), goal: z.string().max(300).default("Grow customers") });

export const analyzeCompetitor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => CompetitorInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await runAI(context, "competitor_analyzer", `Analyze only the competitor material provided by the user. Do not claim private information or live platform metrics. Return {positioning:string, strengths:string[], gaps:string[], contentPatterns:string[], opportunities:string[], ideasToTest:string[], warning:string}.`, `Industry: ${data.industry}\nCompetitor: ${data.competitor}\nGoal: ${data.goal}\nPublic content/sample material:\n${data.content}`);
    return { ...result, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

const TrendInput = z.object({ industry: z.string().min(2).max(120), platform: z.string().min(2).max(80), audience: z.string().max(300).default("Nigerian consumers"), goal: z.string().max(300).default("Increase reach and conversions") });

export const getTrendRadar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => TrendInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await runAI(context, "trend_radar", `Generate a trend radar from general marketing knowledge. Do not present trends as verified live platform data. Return {trends:[{name:string,signal:"rising"|"steady"|"experimental",why:string,contentAngle:string,hook:string,risk:string}], thisWeekPlan:string[], note:string}.`, `Industry: ${data.industry}\nPlatform: ${data.platform}\nAudience: ${data.audience}\nGoal: ${data.goal}`);
    return { ...result, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

const ABInput = z.object({ topic: z.string().min(2).max(300), variantA: z.string().min(10).max(5000), variantB: z.string().min(10).max(5000), goal: z.string().max(300).default("Conversions") });

export const analyzeABTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => ABInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await runAI(context, "ab_testing", `Compare two marketing variants against the stated goal. Do not declare a statistically significant winner because no experiment data was supplied. Return {comparison:[{criterion:string,a:number,b:number,reason:string}], strengthsA:string[], strengthsB:string[], testPlan:string, primaryMetric:string, whatToMeasure:string[], hypothesisA:string, hypothesisB:string, rewriteA:string, rewriteB:string}. Scores are heuristic 0-100.`, `Topic: ${data.topic}\nGoal: ${data.goal}\nVariant A:\n${data.variantA}\nVariant B:\n${data.variantB}`);
    return { ...result, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });

const AssistantInput = z.object({ message: z.string().min(2).max(5000), history: z.array(z.object({ role: z.enum(["user","assistant"]), content: z.string().max(5000) })).max(12).default([]) });

export const askMarketingAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => AssistantInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireFeatureAccess({ supabase: context.supabase, userId: context.userId, feature: "marketing_assistant" });
    const profile = await context.supabase.from("profiles").select("business_name, industry, tone, target_audience").eq("id", context.userId).maybeSingle();
    const brand = profile.data ?? {};
    const messages = data.history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    const raw = await chatCompletion({ messages: [
      { role: "system", content: `${base}\nYou are the user's AI marketing strategist. Turn vague requests into actionable plans. You can recommend ContentNaija tools such as Campaign Generator, Repurposer, Hook Lab, Content Calendar, Performance Predictor, Competitor Analyzer, Trend Radar and A/B Testing. Return JSON {reply:string, nextActions:string[], suggestedTools:string[]}.` },
      ...messages,
      { role: "user", content: `Brand context: ${JSON.stringify(brand)}\nUser request: ${data.message}` },
    ], temperature: 0.8, response_format: { type: "json_object" } });
    let result: any;
    try { result = JSON.parse(raw); } catch { result = { reply: raw, nextActions: [], suggestedTools: [] }; }
    return { ...result, remaining: context.credit.quota === null ? null : Math.max(0, context.credit.quota - context.credit.used) };
  });


const WhatsAppSalesCopilotInput = z.object({
  conversation: z.string().min(10).max(12000),
  product: z.string().max(500).default(""),
  tone: z.string().min(2).max(80).default("Friendly & professional"),
});

type WhatsAppSalesCopilotOutput = {
  customerIntent: string;
  leadStage: "new_lead" | "interested" | "objection" | "ready_to_buy" | "existing_customer" | "follow_up";
  purchaseIntent: "low" | "medium" | "high";
  summary: string;
  suggestedReply: string;
  alternativeReply: string;
  objectionHandling: string;
  nextAction: string;
  followUpMessage: string;
  questionsToAsk: string[];
  salesSignals: string[];
  warning?: string;
};

function parseMarketingJSON<T>(raw: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("AI returned an invalid response. Please try again.");
    }
    return JSON.parse(match[0]) as T;
  }
}

export const analyzeWhatsAppSales = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth, withGenerationCredit])
  .inputValidator((input: unknown) => WhatsAppSalesCopilotInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireFeatureAccess({
      supabase: context.supabase,
      userId: context.userId,
      feature: "whatsapp_sales_copilot",
    });

    const profile = await context.supabase
      .from("profiles")
      .select("business_name, industry, tone, target_audience")
      .eq("id", context.userId)
      .maybeSingle();

    const brand = profile.data ?? {};

    const raw = await chatCompletion({
      messages: [
        {
          role: "system",
          content: `${base}
You are the WhatsApp Sales Copilot inside ContentNaija AI. Your job is to help a Nigerian business respond to real customer conversations in a helpful, ethical, conversion-focused way.

Rules:
- Analyze only the conversation and business context provided.
- Never invent prices, stock, delivery fees, discounts, guarantees, policies, testimonials, customer names, or product facts.
- If a fact is missing, phrase the response so the seller can confirm it.
- Do not pressure, deceive, impersonate, or make unsupported urgency claims.
- Keep suggested WhatsApp replies natural and concise. Use light Nigerian expressions or pidgin only when the selected tone makes it appropriate.
- Identify the customer's likely buying stage and intent from the supplied messages.
- If there is an objection, explain how to address it without arguing.
- Return JSON only with this exact shape:
{
  "customerIntent": "string",
  "leadStage": "new_lead|interested|objection|ready_to_buy|existing_customer|follow_up",
  "purchaseIntent": "low|medium|high",
  "summary": "string",
  "suggestedReply": "string",
  "alternativeReply": "string",
  "objectionHandling": "string",
  "nextAction": "string",
  "followUpMessage": "string",
  "questionsToAsk": ["string"],
  "salesSignals": ["string"],
  "warning": "string"
}
Use an empty string for warning when there is no material warning.`,
        },
        {
          role: "user",
          content: `Business context:
${JSON.stringify(brand)}

Product / offer supplied by seller:
${data.product || "Not provided"}

Desired reply tone:
${data.tone}

WhatsApp conversation:
${data.conversation}`,
        },
      ],
      temperature: 0.65,
      response_format: { type: "json_object" },
    });

    const result = parseMarketingJSON<WhatsAppSalesCopilotOutput>(raw);

    const allowedStages = new Set([
      "new_lead",
      "interested",
      "objection",
      "ready_to_buy",
      "existing_customer",
      "follow_up",
    ]);
    const allowedIntent = new Set(["low", "medium", "high"]);

    if (!allowedStages.has(result.leadStage) || !allowedIntent.has(result.purchaseIntent)) {
      throw new Error("AI returned an unexpected sales analysis. Please try again.");
    }

    if (!result.suggestedReply || !result.nextAction) {
      throw new Error("AI returned an incomplete sales response. Please try again.");
    }

    try {
      await context.supabase.from("generated_content").insert({
        user_id: context.userId,
        generator_type: "whatsapp_sales_copilot",
        brand_id: null,
        inputs: {
          conversation: data.conversation,
          product: data.product,
          tone: data.tone,
        },
        output: result,
      });
    } catch (error) {
      console.error("Failed to save WhatsApp Sales Copilot result:", error);
    }

    return {
      ...result,
      remaining:
        context.credit.quota === null
          ? null
          : Math.max(0, context.credit.quota - context.credit.used),
    };
  });
