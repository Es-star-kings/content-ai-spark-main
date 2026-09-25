import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";

export function MarketingToolShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8"><header><div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-primary text-primary-foreground"><Sparkles className="h-4 w-4" /></span><div><h1 className="text-2xl font-bold sm:text-3xl">{title}</h1><p className="text-sm text-muted-foreground">{description}</p></div></div></header>{children}</div>;
}
