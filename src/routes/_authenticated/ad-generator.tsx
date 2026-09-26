import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { WandSparkles, Copy, Check, RefreshCw, Target, Lightbulb } from "lucide-react";
import { MarketingToolShell } from "@/components/marketing/MarketingToolShell";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { generateAIAd } from "@/lib/ad-generator.functions";

export const Route = createFileRoute("/_authenticated/ad-generator")({
  head: () => ({
    meta: [
      { title: "AI Ad Generator — ContentNaija AI" },
      {
        name: "description",
        content: "Create platform-ready ad copy and creative directions for Nigerian businesses.",
      },
    ],
  }),
  component: AdGeneratorPage,
});

type Variant = {
  angle: string;
  hook: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
  creativeDirection: string;
};

type Result = {
  platform: string;
  objective: string;
  angleSummary: string;
  variants: Variant[];
  complianceNotes: string[];
  remaining: number | null;
};

const platforms = ["Instagram / Facebook", "Google Search", "WhatsApp", "TikTok"] as const;
const objectives = ["Sales", "Leads", "Website traffic", "Messages", "Brand awareness"] as const;
const tones = ["Friendly", "Professional", "Bold", "Premium", "Urgent", "Playful", "Natural Nigerian"] as const;

function AdGeneratorPage() {
  const fn = useServerFn(generateAIAd);
  const [product, setProduct] = useState("");
  const [offer, setOffer] = useState("");
  const [platform, setPlatform] = useState<(typeof platforms)[number]>("Instagram / Facebook");
  const [objective, setObjective] = useState<(typeof objectives)[number]>("Sales");
  const [audience, setAudience] = useState("");
  const [keyBenefit, setKeyBenefit] = useState("");
  const [tone, setTone] = useState<(typeof tones)[number]>("Friendly");
  const [callToAction, setCallToAction] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      fn({
        data: {
          product,
          offer,
          platform,
          objective,
          audience,
          tone,
          keyBenefit,
          callToAction,
        },
      }),
    onSuccess: (data) => setResult(data as Result),
  });

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1500);
  }

  const canGenerate = product.trim().length >= 2 && audience.trim().length >= 2;

  return (
    <MarketingToolShell
      title="AI Ad Generator"
      description="Build platform-ready ads with multiple angles, hooks and creative direction — without inventing claims."
    >
      <div className="grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" />
              Campaign brief
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Give the AI the facts you actually want to advertise.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Product / service *</Label>
              <Input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="e.g. Premium sneakers" />
            </div>
            <div className="space-y-2">
              <Label>Offer (optional)</Label>
              <Input value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="e.g. ₦35,000 — seller-provided offer" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Platform" value={platform} onChange={setPlatform} options={platforms} />
              <SelectField label="Objective" value={objective} onChange={setObjective} options={objectives} />
            </div>
            <div className="space-y-2">
              <Label>Target audience *</Label>
              <Textarea value={audience} onChange={(e) => setAudience(e.target.value)} rows={3} placeholder="e.g. Lagos professionals who want stylish everyday sneakers" />
            </div>
            <div className="space-y-2">
              <Label>Key benefit (optional)</Label>
              <Textarea value={keyBenefit} onChange={(e) => setKeyBenefit(e.target.value)} rows={2} placeholder="What genuine benefit should the ad focus on?" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Tone" value={tone} onChange={setTone} options={tones} />
              <div className="space-y-2">
                <Label>CTA (optional)</Label>
                <Input value={callToAction} onChange={(e) => setCallToAction(e.target.value)} placeholder="e.g. Send us a DM" />
              </div>
            </div>
            <Button className="w-full" size="lg" disabled={!canGenerate || mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Creating ad angles…
                </>
              ) : (
                <>
                  <WandSparkles className="mr-2 h-4 w-4" /> Generate 3 ad angles
                </>
              )}
            </Button>
            {mutation.error && <p className="text-sm text-destructive">{mutation.error.message}</p>}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!result ? (
            <Card className="min-h-[520px]">
              <CardContent className="flex min-h-[520px] flex-col items-center justify-center p-8 text-center">
                <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-primary">
                  <WandSparkles className="h-7 w-7" />
                </span>
                <h2 className="text-lg font-semibold">Your ad workspace is ready</h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Generate three different angles so you can test the message instead of relying on one version.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{result.platform}</CardTitle>
                    <Badge variant="outline">{result.objective}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{result.angleSummary}</p>
                </CardHeader>
              </Card>

              {result.variants.map((variant, index) => (
                <VariantCard
                  key={`${variant.angle}-${index}`}
                  variant={variant}
                  index={index}
                  copied={copied}
                  onCopy={copy}
                />
              ))}

              {result.complianceNotes?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Before you publish</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    {result.complianceNotes.map((note) => <p key={note}>• {note}</p>)}
                  </CardContent>
                </Card>
              )}

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{result.remaining === null ? "Unlimited generations" : `${result.remaining} generations remaining`}</span>
                <Button variant="outline" onClick={() => setResult(null)}>Create another ad</Button>
              </div>
            </>
          )}
        </div>
      </div>
    </MarketingToolShell>
  );
}

function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
    </div>
  );
}

function VariantCard({
  variant,
  index,
  copied,
  onCopy,
}: {
  variant: Variant;
  index: number;
  copied: string | null;
  onCopy: (text: string, key: string) => void;
}) {
  const combined = [
    variant.hook,
    variant.primaryText,
    variant.headline,
    variant.description,
    variant.cta,
  ].filter(Boolean).join("\n\n");

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Angle {index + 1}: {variant.angle}</CardTitle>
        <Button variant="ghost" size="sm" onClick={() => onCopy(combined, `variant-${index}`)}>
          {copied === `variant-${index}` ? <><Check className="mr-1.5 h-4 w-4" /> Copied</> : <><Copy className="mr-1.5 h-4 w-4" /> Copy</>}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <OutputBlock label="Hook" text={variant.hook} />
        <OutputBlock label="Primary text" text={variant.primaryText} />
        <div className="grid gap-4 sm:grid-cols-2">
          <OutputBlock label="Headline" text={variant.headline} />
          <OutputBlock label="Description" text={variant.description} />
        </div>
        <OutputBlock label="CTA" text={variant.cta} />
        <div className="rounded-xl bg-accent p-4">
          <p className="flex items-center gap-2 text-sm font-medium"><Lightbulb className="h-4 w-4" /> Creative direction</p>
          <p className="mt-1 text-sm text-muted-foreground">{variant.creativeDirection}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function OutputBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 rounded-xl bg-muted p-3 text-sm whitespace-pre-wrap">{text || "—"}</div>
    </div>
  );
}
