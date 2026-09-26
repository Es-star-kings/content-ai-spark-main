import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Palette, Copy, Check, RefreshCw, Sparkles, ImageIcon } from "lucide-react";
import { MarketingToolShell } from "@/components/marketing/MarketingToolShell";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { generateCreativeStudio } from "@/lib/creative.functions";

export const Route=createFileRoute("/_authenticated/creative-studio")({head:()=>({meta:[{title:"AI Creative Studio — ContentNaija AI"}]}),component:Page});
const formats=["Campaign Kit","Social Post","Carousel","Story","Flyer","Product Creative"] as const;const tones=["Friendly","Professional","Bold","Premium","Playful","Natural Nigerian"] as const;const objectives=["Sales","Leads","Engagement","Awareness","Launch"] as const;
type Variant={name:string;hook:string;copy:string;visualAngle:string};type Result={creativeConcept:string;creativeDirection:string;headline:string;primaryCopy:string;shortCopy:string;caption:string;cta:string;visualPrompt:string;layout:string;colorMood:string;assetList:string[];variants:Variant[];usageNotes:string[];format:string;remaining:number|null};
function Page(){const fn=useServerFn(generateCreativeStudio);const [product,setProduct]=useState("");const [audience,setAudience]=useState("");const [offer,setOffer]=useState("");const [benefit,setBenefit]=useState("");const [format,setFormat]=useState<(typeof formats)[number]>("Campaign Kit");const [tone,setTone]=useState<(typeof tones)[number]>("Friendly");const [objective,setObjective]=useState<(typeof objectives)[number]>("Sales");const [result,setResult]=useState<Result|null>(null);const [copied,setCopied]=useState(false);const m=useMutation({mutationFn:()=>fn({data:{product,audience,offer,keyBenefit:benefit,format,brandTone:tone,objective}}),onSuccess:r=>setResult(r as Result)});const copy=async()=>{if(!result)return;await navigator.clipboard.writeText([result.headline,result.primaryCopy,result.shortCopy,result.caption,result.cta,result.visualPrompt,...result.variants.map(v=>`${v.name}\n${v.hook}\n${v.copy}\n${v.visualAngle}`)].join("\n\n"));setCopied(true);setTimeout(()=>setCopied(false),1500)};return <MarketingToolShell title="AI Creative Studio" description="Create a coordinated campaign creative package from one brief — copy, visual direction, layouts and testable angles."><div className="grid gap-6 lg:grid-cols-[.85fr_1.15fr]"><Card><CardHeader><CardTitle className="flex items-center gap-2"><Palette className="h-5 w-5 text-primary"/>Creative brief</CardTitle><p className="text-sm text-muted-foreground">One brief can power a complete creative concept.</p></CardHeader><CardContent className="space-y-4"><Field label="Product / service *"><Input value={product} onChange={e=>setProduct(e.target.value)} placeholder="e.g. Premium sneakers"/></Field><Field label="Target audience *"><Textarea value={audience} onChange={e=>setAudience(e.target.value)} rows={3} placeholder="Who should this creative speak to?"/></Field><Field label="Offer"><Input value={offer} onChange={e=>setOffer(e.target.value)} placeholder="Optional seller-provided offer"/></Field><Field label="Key benefit"><Textarea value={benefit} onChange={e=>setBenefit(e.target.value)} rows={2} placeholder="Genuine benefit to emphasize"/></Field><div className="grid gap-4 sm:grid-cols-2"><Select label="Format" value={format} set={setFormat} options={formats}/><Select label="Objective" value={objective} set={setObjective} options={objectives}/><Select label="Tone" value={tone} set={setTone} options={tones}/></div><Button className="w-full" size="lg" disabled={!product.trim()||!audience.trim()||m.isPending} onClick={()=>m.mutate()}>{m.isPending?<><RefreshCw className="mr-2 h-4 w-4 animate-spin"/>Building creative…</>:<><Sparkles className="mr-2 h-4 w-4"/>Create Creative Package</>}</Button>{m.error&&<p className="text-sm text-destructive">{m.error.message}</p>}</CardContent></Card><div className="space-y-4">{!result?<Card className="min-h-[560px]"><CardContent className="flex min-h-[560px] flex-col items-center justify-center p-8 text-center"><span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-primary"><Palette className="h-7 w-7"/></span><h2 className="text-lg font-semibold">Your creative workspace is ready</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">Get a concept, campaign copy, visual prompt, layout guidance and multiple creative angles you can turn into images or designs.</p></CardContent></Card>:<><Card><CardHeader><div className="flex flex-wrap items-center gap-2"><CardTitle>{result.creativeConcept}</CardTitle><Badge variant="outline">{result.format}</Badge><Button className="ml-auto" variant="outline" size="sm" onClick={copy}>{copied?<><Check className="mr-1.5 h-4 w-4"/>Copied</>:<><Copy className="mr-1.5 h-4 w-4"/>Copy package</>}</Button></div></CardHeader><CardContent className="space-y-4"><Block title="Creative direction" text={result.creativeDirection}/><div className="grid gap-4 sm:grid-cols-2"><Block title="Headline" text={result.headline}/><Block title="CTA" text={result.cta}/></div><Block title="Primary copy" text={result.primaryCopy}/><Block title="Short copy" text={result.shortCopy}/><Block title="Caption" text={result.caption}/></CardContent></Card><Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><ImageIcon className="h-4 w-4"/>Visual production</CardTitle></CardHeader><CardContent className="space-y-4"><Block title="AI image / design prompt" text={result.visualPrompt}/><div className="grid gap-4 sm:grid-cols-2"><Block title="Layout" text={result.layout}/><Block title="Colour mood" text={result.colorMood}/></div><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Asset list</p><ul className="mt-1 space-y-1 text-sm text-muted-foreground">{result.assetList.map(x=><li key={x}>• {x}</li>)}</ul></div></CardContent></Card><div className="space-y-3">{result.variants?.map((v,i)=><Card key={i}><CardHeader><CardTitle className="text-base">Angle {i+1}: {v.name}</CardTitle></CardHeader><CardContent className="space-y-3"><Block title="Hook" text={v.hook}/><Block title="Copy" text={v.copy}/><Block title="Visual angle" text={v.visualAngle}/></CardContent></Card>)}</div><Card><CardContent className="p-5"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Usage notes</p><ul className="mt-1 space-y-1 text-sm text-muted-foreground">{result.usageNotes?.map(x=><li key={x}>• {x}</li>)}</ul></CardContent></Card><div className="flex justify-between text-xs text-muted-foreground"><span>{result.remaining===null?"Unlimited generations":`${result.remaining} generations remaining`}</span><Button variant="outline" onClick={()=>setResult(null)}>Create another</Button></div></>}</div></div></MarketingToolShell>}
function Select<T extends readonly string[]>({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: T[number];
  set: React.Dispatch<React.SetStateAction<T[number]>>;
  options: T;
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(e) => set(e.target.value as T[number])}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </Field>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Block({
  title,
  text,
}: {
  title: string;
  text: string;
}) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="mt-1 whitespace-pre-wrap rounded-xl bg-muted p-3 text-sm">
        {text || "—"}
      </div>
    </div>
  );
}