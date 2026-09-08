import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock } from "lucide-react";
import { getFeatureLabel, getRequiredTierForFeature, type Feature } from "@/lib/entitlements";
import React from "react";

export function PremiumLock({ feature, className, children }: { feature: Feature; className?: string; children?: React.ReactNode }) {
  const required = getRequiredTierForFeature(feature);
  const label = required === "agency" ? "Agency" : required === "pro" ? "Pro" : "Free";
  const featureLabel = getFeatureLabel(feature);

  return (
    <Card className={"border-dashed border-amber-500/60 bg-amber-500/5 p-5 " + (className ?? "")}>
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-amber-500/15 p-2 text-amber-600">
          <Lock className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-700">{featureLabel} — {label}</p>
          <p className="mt-1 text-sm text-muted-foreground">Unlock {featureLabel.toLowerCase()} with {label} to access this capability in ContentNaija.</p>
          <div className="mt-3 flex items-center gap-3">
            <Button className="gap-2" onClick={() => (window.location.href = "/pricing")}>Upgrade to {label}</Button>
            {children}
          </div>
        </div>
      </div>
    </Card>
  );
}

export default PremiumLock;
