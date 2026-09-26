import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Bot, Clipboard, Check, MessageCircle, Sparkles, UserRound, ArrowRight, RefreshCw } from "lucide-react";
import { MarketingToolShell } from "@/components/marketing/MarketingToolShell";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { analyzeWhatsAppSales } from "@/lib/marketing.functions";

export const Route = createFileRoute("/_authenticated/whatsapp/sales-copilot")({
  head: () => ({
    meta: [
      { title: "WhatsApp Sales Copilot — ContentNaija AI" },
      {
        name: "description",
        content:
          "Analyze WhatsApp customer conversations and generate practical sales replies, objection handling and follow-ups for Nigerian businesses.",
      },
    ],
  }),
  component: Page,
});

type CopilotResult = {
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
  remaining: number | null;
};

const leadLabels: Record<CopilotResult["leadStage"], string> = {
  new_lead: "New lead",
  interested: "Interested",
  objection: "Objection",
  ready_to_buy: "Ready to buy",
  existing_customer: "Existing customer",
  follow_up: "Follow-up",
};

function Page() {
  const fn = useServerFn(analyzeWhatsAppSales);
  const [conversation, setConversation] = useState("");
  const [product, setProduct] = useState("");
  const [tone, setTone] = useState("Friendly & professional");
  const [result, setResult] = useState<CopilotResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      fn({
        data: {
          conversation,
          product,
          tone,
        },
      }),
    onSuccess: (data) => setResult(data as CopilotResult),
  });

  async function copy(text: string, key: string) {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    window.setTimeout(() => setCopied(null), 1600);
  }

  function reset() {
    setConversation("");
    setProduct("");
    setResult(null);
    mutation.reset();
  }

  return (
    <MarketingToolShell
      title="WhatsApp Sales Copilot"
      description="Turn customer chats into smarter replies, objection handling and clear next sales actions — built for Nigerian businesses."
    >
      <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              Analyze a customer conversation
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Paste the relevant WhatsApp messages. Remove private details you
              don't need the AI to see.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label>Customer conversation</Label>
              <Textarea
                value={conversation}
                onChange={(e) => setConversation(e.target.value)}
                rows={11}
                placeholder={`Customer: How much is the shoe?\nYou: ₦35,000\nCustomer: Hmm, that's expensive. Can you do ₦30k?\nCustomer: And do you deliver to Lekki?`}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Product / offer</Label>
                <Input
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  placeholder="e.g. Premium sneakers — ₦35,000"
                />
              </div>
              <div className="space-y-2">
                <Label>Reply tone</Label>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option>Friendly & professional</option>
                  <option>Warm & persuasive</option>
                  <option>Concise & direct</option>
                  <option>Natural Nigerian</option>
                  <option>Light Nigerian Pidgin</option>
                </select>
              </div>
            </div>

            <Button
              className="w-full"
              size="lg"
              disabled={mutation.isPending || conversation.trim().length < 10}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing conversation…
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Analyze & create sales reply
                </>
              )}
            </Button>

            {mutation.error && (
              <p className="text-sm text-destructive">
                {mutation.error.message}
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!result ? (
            <Card className="h-full min-h-[420px]">
              <CardContent className="flex h-full min-h-[420px] flex-col items-center justify-center p-8 text-center">
                <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-primary">
                  <Bot className="h-7 w-7" />
                </span>
                <h2 className="text-lg font-semibold">Your sales copilot is ready</h2>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Paste a real customer conversation and get a reply, lead
                  assessment, objection response and next action in one pass.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <UserRound className="h-5 w-5 text-primary" />
                    Lead snapshot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Badge>{leadLabels[result.leadStage]}</Badge>
                    <Badge variant="outline">
                      {result.purchaseIntent} purchase intent
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Customer intent
                    </p>
                    <p className="mt-1 text-sm">{result.customerIntent}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{result.summary}</p>
                </CardContent>
              </Card>

              <ReplyCard
                title="Suggested reply"
                icon={<MessageCircle className="h-4 w-4" />}
                text={result.suggestedReply}
                onCopy={() => copy(result.suggestedReply, "reply")}
                copied={copied === "reply"}
              />

              <ReplyCard
                title="Alternative angle"
                icon={<Sparkles className="h-4 w-4" />}
                text={result.alternativeReply}
                onCopy={() => copy(result.alternativeReply, "alternative")}
                copied={copied === "alternative"}
              />

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Sales intelligence</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div>
                    <p className="font-medium">Handle the objection</p>
                    <p className="mt-1 text-muted-foreground">{result.objectionHandling}</p>
                  </div>
                  <div className="rounded-xl bg-accent p-4">
                    <p className="flex items-center gap-2 font-medium">
                      <ArrowRight className="h-4 w-4" /> Next action
                    </p>
                    <p className="mt-1 text-muted-foreground">{result.nextAction}</p>
                  </div>
                  <div>
                    <p className="font-medium">Follow-up if they go quiet</p>
                    <p className="mt-1 text-muted-foreground">{result.followUpMessage}</p>
                  </div>
                  {result.questionsToAsk.length > 0 && (
                    <div>
                      <p className="font-medium">Questions to ask</p>
                      <ul className="mt-2 space-y-1 text-muted-foreground">
                        {result.questionsToAsk.map((q) => (
                          <li key={q}>• {q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.salesSignals.length > 0 && (
                    <div>
                      <p className="font-medium">Sales signals</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {result.salesSignals.map((signal) => (
                          <Badge key={signal} variant="outline">{signal}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {result.warning && (
                    <p className="rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground">
                      {result.warning}
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {result.remaining === null
                    ? "Unlimited generations"
                    : `${result.remaining} generations remaining`}
                </p>
                <Button variant="outline" onClick={reset}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  New conversation
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </MarketingToolShell>
  );
}

function ReplyCard({
  title,
  icon,
  text,
  onCopy,
  copied,
}: {
  title: string;
  icon: React.ReactNode;
  text: string;
  onCopy: () => void;
  copied: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          {icon}
          {title}
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onCopy}>
          {copied ? (
            <>
              <Check className="mr-1.5 h-4 w-4" /> Copied
            </>
          ) : (
            <>
              <Clipboard className="mr-1.5 h-4 w-4" /> Copy
            </>
          )}
        </Button>
      </CardHeader>
      <CardContent>
        <div className="rounded-xl bg-muted p-4 text-sm leading-6 whitespace-pre-wrap">
          {text}
        </div>
      </CardContent>
    </Card>
  );
}
