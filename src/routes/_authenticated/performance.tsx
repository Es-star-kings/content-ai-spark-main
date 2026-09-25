import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MarketingToolShell } from "@/components/marketing/MarketingToolShell";
import { predictPerformance } from "@/lib/marketing.functions";
import { Gauge, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/performance")({ head: () => ({ meta: [{ title: "Performance Predictor — ContentNaija AI" }] }), component: Page });
function Page() { const fn=useServerFn(predictPerformance); const [content,setContent]=useState(""); const [goal,setGoal]=useState("Get more WhatsApp orders"); const m=useMutation({mutationFn:()=>fn({ data: { content, goal } })}); const r:any=m.data;
return <MarketingToolShell title="Performance Predictor" description="Get an AI heuristic before you publish. Scores are estimates, not platform guarantees."><Card><CardHeader><CardTitle>Analyze your content</CardTitle></CardHeader><CardContent className="space-y-4"><Input value={goal} onChange={e=>setGoal(e.target.value)} placeholder="Goal"/><Textarea value={content} onChange={e=>setContent(e.target.value)} rows={9} placeholder="Paste your caption, script, ad copy or post here..."/><Button disabled={m.isPending||content.length<20} onClick={()=>m.mutate()}><Sparkles className="mr-2 h-4 w-4"/>{m.isPending?"Analyzing…":"Predict performance"}</Button>{m.error&&<p className="text-sm text-destructive">{m.error.message}</p>}</CardContent></Card>{r&&<div className="grid gap-4 lg:grid-cols-3"><Card className="lg:col-span-1"><CardContent className="pt-6 text-center"><Gauge className="mx-auto h-8 w-8 text-primary"/><div className="mt-2 text-5xl font-bold">{r.score}<span className="text-xl text-muted-foreground">/100</span></div><p className="mt-2 font-medium">{r.verdict}</p></CardContent></Card><Card className="lg:col-span-2"><CardHeader><CardTitle>What to improve</CardTitle></CardHeader><CardContent className="space-y-3">{(r.dimensions??[]).map((d:any)=><div key={d.name}><div className="flex justify-between text-sm"><span>{d.name}</span><b>{d.score}</b></div><p className="text-xs text-muted-foreground">{d.reason}</p></div>)}<div className="rounded-xl bg-accent p-4"><b>AI revision</b><p className="mt-1 whitespace-pre-wrap text-sm">{r.revised_content}</p></div></CardContent></Card></div>}</MarketingToolShell> }
