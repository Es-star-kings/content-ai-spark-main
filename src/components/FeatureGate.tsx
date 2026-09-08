import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentSubscriptionTier } from "@/lib/generators.functions";
import {
  canAccessFeature,
  getFeatureLabel,
  getRequiredTierForFeature,
  type Feature,
  type SubscriptionTier,
  getBrandKitLimitForTier,
} from "@/lib/entitlements";
import { useMemo } from "react";

export function FeatureGate({
  feature,
  children,
  fallback,
}: {
  feature: Feature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const tierFn = useServerFn(getCurrentSubscriptionTier);
  const { data } = useQuery({
    queryKey: ["subscription-tier"],
    queryFn: () => tierFn(),
  });

  const currentTier = ((data?.tier ?? "free") as SubscriptionTier) || "free";
  const requiredTier = getRequiredTierForFeature(feature);
  const allowed = canAccessFeature(currentTier, feature);

  if (allowed) return <>{children}</>;
  if (fallback) return <>{fallback}</>;

  const requiredLabel = requiredTier === "agency" ? "Agency" : requiredTier === "pro" ? "Pro" : "Free";

  return (
    <Card className="border-dashed border-amber-500/60 bg-amber-500/5 p-5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-amber-500/15 p-2 text-amber-600">
          <Lock className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-700">{getFeatureLabel(feature)} requires {requiredLabel}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upgrade to {requiredLabel} to unlock this feature on your ContentNaija account.
          </p>
          <Button className="mt-3 gap-2" onClick={() => window.location.assign("/pricing")}>
            Upgrade to {requiredLabel} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function useSubscriptionTier(): SubscriptionTier {
  const tierFn = useServerFn(getCurrentSubscriptionTier);
  const { data } = useQuery({ queryKey: ["subscription-tier"], queryFn: () => tierFn() });
  return ((data?.tier ?? "free") as SubscriptionTier) || "free";
}

export function LockedAction({
  feature,
  children,
  className,
  label,
}: {
  feature: Feature;
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  const tier = useSubscriptionTier();
  const allowed = useMemo(() => canAccessFeature(tier, feature), [tier, feature]);

  if (allowed) return <>{children}</>;

  const requiredTier = getRequiredTierForFeature(feature);
  const requiredLabel = requiredTier === "agency" ? "Agency" : requiredTier === "pro" ? "Pro" : "Free";
  const featureLabel = getFeatureLabel(feature);

  return (
    <div className={className}>
      <Button className="h-11 w-full opacity-95" onClick={() => window.location.assign("/pricing")}>
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4" />
          <span>{label ?? `Unlock ${featureLabel} — ${requiredLabel}`}</span>
        </div>
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">{featureLabel} is available on {requiredLabel}. <a className="text-primary underline" href="/pricing">See plans</a></p>
    </div>
  );
}

export function getBrandLimitForTier(tier: SubscriptionTier): number | null {
  return getBrandKitLimitForTier(tier);
}
