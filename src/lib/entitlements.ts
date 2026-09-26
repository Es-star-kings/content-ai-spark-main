export type SubscriptionTier = "free" | "pro" | "agency";

export type Feature =
  | "instagram_captions"
  | "whatsapp_broadcasts"
  | "brand_kits"
  | "flyer_copy"
  | "content_calendar"
  | "image_generation"
  | "whatsapp_status"
  | "whatsapp_followup"
  | "whatsapp_promo"
  | "whatsapp_holiday"
  | "scheduling"
  | "shareable_links"
  | "team_workspaces"
  | "client_sharing"
  | "priority_ai"
  | "performance_predictor"
  | "competitor_analyzer"
  | "trend_radar"
  | "ab_testing"
  | "marketing_assistant"
  | "whatsapp_sales_copilot"
  | "ai_ad_generator"
  | "ai_video_ads"
  | "ai_creative_studio";

export const TIER_PRIORITY: Record<SubscriptionTier, number> = {
  free: 0,
  pro: 1,
  agency: 2,
};

export const FEATURE_REQUIREMENTS: Record<Feature, SubscriptionTier> = {
  instagram_captions: "free",
  whatsapp_broadcasts: "free",
  brand_kits: "free",
  flyer_copy: "pro",
  content_calendar: "pro",
  image_generation: "pro",
  whatsapp_status: "pro",
  whatsapp_followup: "pro",
  whatsapp_promo: "pro",
  whatsapp_holiday: "pro",
  scheduling: "pro",
  shareable_links: "pro",
  team_workspaces: "agency",
  client_sharing: "agency",
  priority_ai: "pro",
  performance_predictor: "pro",
  competitor_analyzer: "pro",
  trend_radar: "pro",
  ab_testing: "pro",
  marketing_assistant: "pro",
  whatsapp_sales_copilot: "pro",
  ai_ad_generator: "pro",
  ai_video_ads: "pro",
  ai_creative_studio: "pro",
};

export function getRequiredTierForFeature(feature: Feature): SubscriptionTier {
  return FEATURE_REQUIREMENTS[feature];
}

export function canAccessFeature(
  tier: SubscriptionTier,
  feature: Feature,
): boolean {
  return (
    TIER_PRIORITY[tier] >=
    TIER_PRIORITY[getRequiredTierForFeature(feature)]
  );
}

export function getBrandKitLimitForTier(
  tier: SubscriptionTier,
): number | null {
  switch (tier) {
    case "free":
      return 1;
    case "pro":
      return 3;
    case "agency":
      return null;
    default:
      return 1;
  }
}

export function getFeatureLabel(feature: Feature): string {
  const labels: Record<Feature, string> = {
    instagram_captions: "Instagram captions",
    whatsapp_broadcasts: "WhatsApp broadcasts",
    brand_kits: "Brand kits",
    flyer_copy: "Flyer copy",
    content_calendar: "Content calendars",
    image_generation: "Image generation",
    whatsapp_status: "WhatsApp statuses",
    whatsapp_followup: "WhatsApp follow-ups",
    whatsapp_promo: "WhatsApp promos",
    whatsapp_holiday: "Holiday campaigns",
    scheduling: "Scheduling",
    shareable_links: "Shareable links",
    team_workspaces: "Team workspaces",
    client_sharing: "Client sharing",
    priority_ai: "Priority AI",
    performance_predictor: "Performance Predictor",
    competitor_analyzer: "Competitor Analyzer",
    trend_radar: "Trend Radar",
    ab_testing: "A/B Testing",
    marketing_assistant: "AI Marketing Assistant",
    whatsapp_sales_copilot: "WhatsApp Sales Copilot",
    ai_ad_generator: "AI Ad Generator",
    ai_video_ads: "AI Video Ads",
    ai_creative_studio: "AI Creative Studio",
  };

  return labels[feature];
}

export class FeatureAccessError extends Error {
  feature: Feature;
  requiredTier: SubscriptionTier;
  currentTier: SubscriptionTier;

  constructor(
    feature: Feature,
    currentTier: SubscriptionTier,
    requiredTier: SubscriptionTier = getRequiredTierForFeature(feature),
  ) {
    const requiredLabel =
      requiredTier === "agency"
        ? "Agency"
        : requiredTier === "pro"
          ? "Pro"
          : "Free";

    const currentLabel =
      currentTier === "agency"
        ? "Agency"
        : currentTier === "pro"
          ? "Pro"
          : "Free";

    super(
      `${getFeatureLabel(feature)} is available on ${requiredLabel} and above. Your account is on ${currentLabel}.`,
    );

    this.name = "FeatureAccessError";
    this.feature = feature;
    this.requiredTier = requiredTier;
    this.currentTier = currentTier;
  }
}

export async function getActiveSubscriptionTier(
  supabase: any,
  userId: string,
): Promise<SubscriptionTier> {
  const { data, error } = await supabase.rpc("get_active_tier", {
    _user_id: userId,
  });

  if (error) {
    const message =
      error?.message ?? "Unable to determine subscription tier.";

    throw new Error(
      `Unable to load your active subscription: ${message}`,
    );
  }

  return (data ?? "free") as SubscriptionTier;
}

export async function requireFeatureAccess({
  supabase,
  userId,
  feature,
}: {
  supabase: any;
  userId: string;
  feature: Feature;
}): Promise<SubscriptionTier> {
  const currentTier = await getActiveSubscriptionTier(supabase, userId);

  if (!canAccessFeature(currentTier, feature)) {
    throw new FeatureAccessError(feature, currentTier);
  }

  return currentTier;
}