import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  AlertCircle,
  Archive,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin â€” ContentNaija AI" }] }),
  component: AdminPage,
});

type ContactMessage = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: "unread" | "read" | "replied" | "archived";
  created_at: string;
  read_at: string | null;
};

type AdminUser = {
  id: string;
  email?: string | null;
  full_name?: string | null;
  business_name?: string | null;
  created_at?: string;
};

type RecentActivity = {
  id: string;
  user_id: string;
  generator_type: string;
  created_at: string;
};

const TYPE_LABEL: Record<string, string> = {
  instagram_caption: "Instagram",
  whatsapp_campaign: "WhatsApp",
  wa_broadcast: "WA Broadcast",
  wa_status: "WA Status",
  wa_followup: "WA Follow-up",
  wa_promo: "WA Promo",
  wa_holiday: "Holiday",
  flyer_copy: "Flyer",
  content_calendar: "Calendar",
};

export function AdminPage() {
  const roles = useServerFn(getMyRoles);
  const overview = useServerFn(getAdminOverview);
  const grant = useServerFn(setUserRole);
  const messages = useServerFn(getAdminMessages);
  const updateMessage = useServerFn(updateContactMessageStatus);

  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [messageSearch, setMessageSearch] = useState("");

  const rolesQ = useQuery({ queryKey: ["my-roles"], queryFn: () => roles() });
  const isAdmin = rolesQ.data?.roles.includes("admin");

  const dataQ = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => overview(),
    enabled: !!isAdmin,
    retry: false,
  });

  const messagesQ = useQuery({
    queryKey: ["admin-messages"],
    queryFn: () => messages(),
    enabled: !!isAdmin,
    retry: false,
  });

  const allMessages = (messagesQ.data?.messages ?? []) as ContactMessage[];
  const unreadCount = allMessages.filter((message) => message.status === "unread").length;

  const filteredMessages = useMemo(() => {
    const query = messageSearch.trim().toLowerCase();
    if (!query) return allMessages;
    return allMessages.filter((message) =>
      [message.name, message.email, message.message, message.status].some((value) =>
        value.toLowerCase().includes(query),
      ),
    );
  }, [allMessages, messageSearch]);

  const selectedMessage = useMemo(() => {
    return (
      allMessages.find((message) => message.id === selectedMessageId) ??
      filteredMessages[0] ??
      null
    );
  }, [allMessages, selectedMessageId, filteredMessages]);

  if (rolesQ.isLoading) {
    return <AdminLoading />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl p-4 sm:p-8">
        <Card className="overflow-hidden border-border/70 shadow-card">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-destructive/10">
              <AlertCircle className="h-6 w-6 text-destructive" />
            </span>
            <h1 className="text-lg font-semibold">Admin access required</h1>
            <p className="max-w-md text-sm text-muted-foreground">
              Your account is not an admin. Ask an existing admin to grant you the role.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  async function toggleAdmin(userId: string, makeAdmin: boolean) {
    try {
      await grant({ data: { user_id: userId, role: "admin", grant: makeAdmin } });
      toast.success(makeAdmin ? "Admin granted" : "Admin revoked");
      await dataQ.refetch();
    } catch (e: any) {
      toast.error(e.message ?? "Failed to update role");
    }
  }

  async function changeMessageStatus(id: string, status: ContactMessage["status"]) {
    try {
      await updateMessage({ data: { id, status } });
      await messagesQ.refetch();
      toast.success(status === "archived" ? "Message archived" : `Message marked ${status}`);
    } catch (e: any) {
      toast.error(e.message ?? "Could not update message");
    }
  }

  const d = dataQ.data;
  const users = (d?.users ?? []) as AdminUser[];
  const recent = (d?.recent ?? []) as RecentActivity[];
  const byType = d?.byType ?? [];
  const totalGenerations = d?.totalContent ?? 0;
  const topGenerator = byType[0];
  const maxGeneratorCount = Math.max(1, ...byType.map((item) => item.count));

  return (
    <div className="min-h-full bg-gradient-hero">
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        <section className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-card sm:p-8">
          <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-48 w-48 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Control center
              </div>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-primary shadow-elegant">
                  <Shield className="h-5 w-5 text-primary-foreground" />
                </span>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin dashboard</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Monitor ContentNaija AI, manage access, and stay on top of enquiries.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  void dataQ.refetch();
                  void messagesQ.refetch();
                }}
                disabled={dataQ.isFetching || messagesQ.isFetching}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${dataQ.isFetching || messagesQ.isFetching ? "animate-spin" : ""}`} />
                Refresh data
              </Button>
              <Button asChild>
                <Link to="/dashboard">
                  Open app <ArrowUpRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard icon={Users} label="Total users" value={d?.totalUsers ?? "â€”"} eyebrow="Platform" />
          <MetricCard icon={Sparkles} label="Generations" value={d?.totalContent ?? "â€”"} eyebrow="All time" />
          <MetricCard icon={Building2} label="Brands" value={d?.totalBrands ?? "â€”"} eyebrow="Workspaces" />
          <MetricCard icon={MessageSquare} label="Unread inbox" value={messagesQ.isLoading ? "â€”" : unreadCount} eyebrow={unreadCount ? "Needs attention" : "All caught up"} />
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          <Card className="overflow-hidden border-border/70 shadow-card">
            <CardContent className="p-0">
              <div className="flex items-center justify-between gap-4 border-b border-border/70 px-5 py-5 sm:px-6">
                <div>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    <h2 className="font-semibold">Generation mix</h2>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Which content tools are being used most.</p>
                </div>
                <Badge variant="secondary">{totalGenerations.toLocaleString()} total</Badge>
              </div>
              <div className="space-y-4 p-5 sm:p-6">
                {dataQ.isLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-xl bg-muted" />)}
                  </div>
                ) : byType.length === 0 ? (
                  <EmptyState icon={Sparkles} title="No generations yet" description="Generator usage will appear here as customers create content." />
                ) : (
                  byType.slice(0, 7).map((item) => {
                    const width = Math.max(5, (item.count / maxGeneratorCount) * 100);
                    return (
                      <div key={item.type}>
                        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                          <span className="font-medium">{TYPE_LABEL[item.type] ?? item.type.replace(/_/g, " ")}</span>
                          <span className="text-xs font-semibold text-muted-foreground">{item.count.toLocaleString()}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-gradient-primary transition-all" style={{ width: `${width}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-border/70 shadow-card">
            <CardContent className="p-0">
              <div className="border-b border-border/70 px-5 py-5 sm:px-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Platform pulse</h2>
                    <p className="mt-1 text-xs text-muted-foreground">A quick operational snapshot.</p>
                  </div>
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent text-accent-foreground">
                    <Sparkles className="h-4 w-4" />
                  </span>
                </div>
              </div>
              <div className="divide-y divide-border/70">
                <PulseRow label="Top generator" value={topGenerator ? (TYPE_LABEL[topGenerator.type] ?? topGenerator.type) : "â€”"} />
                <PulseRow label="Top generator uses" value={topGenerator ? topGenerator.count.toLocaleString() : "â€”"} />
                <PulseRow label="Inbox status" value={unreadCount ? `${unreadCount} unread` : "Clear"} />
                <PulseRow label="Recent activity" value={`${recent.length} events loaded`} />
              </div>
              <div className="p-5 sm:p-6">
                <div className="rounded-2xl bg-muted/60 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Quick actions</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <QuickAction to="/dashboard" label="View app" icon={ArrowUpRight} />
                    <QuickAction to="/analytics" label="Open analytics" icon={BarChart3} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
          <Card className="overflow-hidden border-border/70 shadow-card">
            <CardContent className="p-0">
              <div className="flex flex-col gap-4 border-b border-border/70 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-primary" />
                    <h2 className="font-semibold">Contact inbox</h2>
                    {unreadCount > 0 && <Badge>{unreadCount} unread</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">Manage enquiries from your public website.</p>
                </div>
                <Button variant="outline" size="sm" onClick={() => void messagesQ.refetch()} disabled={messagesQ.isFetching}>
                  <RefreshCw className={`mr-2 h-3.5 w-3.5 ${messagesQ.isFetching ? "animate-spin" : ""}`} />
                  Refresh
                </Button>
              </div>
              <div className="p-5 sm:p-6">
                <div className="relative mb-4">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={messageSearch} onChange={(e) => setMessageSearch(e.target.value)} placeholder="Search names, emails, or messagesâ€¦" className="pl-9" />
                </div>

                {messagesQ.isLoading ? (
                  <div className="rounded-2xl border border-border/70 p-10 text-center text-sm text-muted-foreground">Loading inboxâ€¦</div>
                ) : messagesQ.isError ? (
                  <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm">Could not load the inbox. {messagesQ.error instanceof Error ? messagesQ.error.message : "Please try again."}</div>
                ) : filteredMessages.length === 0 ? (
                  <EmptyState icon={Mail} title="No messages found" description={messageSearch ? "Try a different search." : "New website enquiries will appear here."} />
                ) : (
                  <div className="grid overflow-hidden rounded-2xl border border-border/70 lg:grid-cols-[minmax(250px,0.9fr)_minmax(0,1.35fr)]">
                    <div className="max-h-[520px] divide-y divide-border/70 overflow-y-auto">
                      {filteredMessages.map((message) => (
                        <button
                          key={message.id}
                          type="button"
                          onClick={() => setSelectedMessageId(message.id)}
                          className={`w-full px-4 py-4 text-left transition-colors hover:bg-muted/50 ${selectedMessage?.id === message.id ? "bg-accent/60" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className={`truncate text-sm ${message.status === "unread" ? "font-bold" : "font-medium"}`}>{message.name}</p>
                              <p className="truncate text-xs text-muted-foreground">{message.email}</p>
                            </div>
                            <StatusBadge status={message.status} />
                          </div>
                          <p className={`mt-2 line-clamp-2 text-sm ${message.status === "unread" ? "text-foreground" : "text-muted-foreground"}`}>{message.message}</p>
                          <p className="mt-2 text-[11px] text-muted-foreground">{formatDate(message.created_at)}</p>
                        </button>
                      ))}
                    </div>

                    <div className="min-h-[360px] border-t border-border/70 lg:border-l lg:border-t-0">
                      {selectedMessage ? (
                        <div className="flex h-full flex-col">
                          <div className="flex flex-wrap items-start justify-between gap-4 p-5">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-lg font-semibold">{selectedMessage.name}</h3>
                                <StatusBadge status={selectedMessage.status} />
                              </div>
                              <a className="mt-1 block text-sm text-primary hover:underline" href={`mailto:${selectedMessage.email}`}>{selectedMessage.email}</a>
                              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{formatDate(selectedMessage.created_at)}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {selectedMessage.status === "unread" && <Button size="sm" variant="outline" onClick={() => void changeMessageStatus(selectedMessage.id, "read")}><Check className="mr-1.5 h-4 w-4" /> Read</Button>}
                              {selectedMessage.status !== "replied" && selectedMessage.status !== "archived" && <Button size="sm" onClick={() => void changeMessageStatus(selectedMessage.id, "replied")}>Mark replied</Button>}
                              {selectedMessage.status !== "archived" && <Button size="sm" variant="ghost" onClick={() => void changeMessageStatus(selectedMessage.id, "archived")}><Archive className="mr-1.5 h-4 w-4" /> Archive</Button>}
                              {selectedMessage.status === "archived" && <Button size="sm" variant="outline" onClick={() => void changeMessageStatus(selectedMessage.id, "read")}>Restore</Button>}
                            </div>
                          </div>
                          <Separator />
                          <div className="flex-1 whitespace-pre-wrap p-5 text-sm leading-7 text-foreground">{selectedMessage.message}</div>
                        </div>
                      ) : (
                        <div className="grid h-full min-h-[360px] place-items-center p-8 text-center text-sm text-muted-foreground">Select a message to read it.</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-border/70 shadow-card">
            <CardContent className="p-0">
              <div className="border-b border-border/70 px-5 py-5 sm:px-6">
                <div className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /><h2 className="font-semibold">Recent users</h2></div>
                <p className="mt-1 text-xs text-muted-foreground">Newest accounts and admin access controls.</p>
              </div>
              <div className="max-h-[600px] divide-y divide-border/70 overflow-y-auto">
                {dataQ.isLoading ? (
                  <div className="space-y-3 p-5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}</div>
                ) : users.length === 0 ? (
                  <div className="p-8"><EmptyState icon={Users} title="No users yet" description="New accounts will appear here." /></div>
                ) : users.slice(0, 10).map((user) => (
                  <div key={user.id} className="flex items-center gap-3 px-5 py-4">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent text-sm font-bold text-accent-foreground">{initials(user.full_name || user.email || "U")}</div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{user.full_name || user.email || user.id.slice(0, 8)}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.business_name || user.email || "No business name"}</p>
                    </div>
                    <div className="hidden gap-1.5 sm:flex">
                      <Button size="sm" variant="outline" onClick={() => void toggleAdmin(user.id, true)}>Admin</Button>
                      <Button size="sm" variant="ghost" onClick={() => void toggleAdmin(user.id, false)}>Revoke</Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border/70 p-4">
                <p className="text-center text-xs text-muted-foreground">Showing the 10 newest accounts.</p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <Card className="border-border/70 shadow-card">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div><h2 className="font-semibold">Recent activity</h2><p className="mt-1 text-xs text-muted-foreground">Latest generation events.</p></div>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mt-5 space-y-2">
                {recent.length === 0 ? <EmptyState icon={FileText} title="No activity yet" description="Recent generation events will appear here." /> : recent.slice(0, 8).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-4 rounded-xl border border-border/60 px-3 py-3 text-sm">
                    <div className="flex min-w-0 items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent"><Sparkles className="h-3.5 w-3.5 text-accent-foreground" /></span><span className="truncate font-medium">{TYPE_LABEL[item.generator_type] ?? item.generator_type.replace(/_/g, " ")}</span></div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{formatRelativeDate(item.created_at)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-card">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">Admin shortcuts</h2><p className="mt-1 text-xs text-muted-foreground">Jump to the parts of the product you use most.</p></div><ChevronRight className="h-4 w-4 text-muted-foreground" /></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ShortcutCard to="/analytics" icon={BarChart3} title="Analytics" description="Inspect generation usage." />
                <ShortcutCard to="/brands" icon={Building2} title="Brands" description="Review brand workspaces." />
                <ShortcutCard to="/history" icon={FileText} title="Content history" description="Browse generated content." />
                <ShortcutCard to="/settings" icon={Shield} title="Settings" description="Open account settings." />
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, eyebrow }: { icon: React.ElementType; label: string; value: string | number; eyebrow: string }) {
  return (
    <Card className="group border-border/70 shadow-card transition-transform hover:-translate-y-0.5">
      <CardContent className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{typeof value === "number" ? value.toLocaleString() : value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{eyebrow}</p>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-4 w-4" /></span>
        </div>
      </CardContent>
    </Card>
  );
}

function PulseRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"><span className="text-sm text-muted-foreground">{label}</span><span className="max-w-[55%] truncate text-right text-sm font-semibold">{value}</span></div>;
}

function QuickAction({ to, label, icon: Icon }: { to: "/dashboard" | "/analytics"; label: string; icon: React.ElementType }) {
  return <Link to={to} className="flex items-center justify-between rounded-xl border border-border/70 bg-card px-3 py-2.5 text-sm font-medium transition-colors hover:border-primary/30 hover:bg-accent"><span>{label}</span><Icon className="h-3.5 w-3.5 text-muted-foreground" /></Link>;
}

function ShortcutCard({ to, icon: Icon, title, description }: { to: "/analytics" | "/brands" | "/history" | "/settings"; icon: React.ElementType; title: string; description: string }) {
  return <Link to={to} className="group rounded-2xl border border-border/70 p-4 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/50"><span className="grid h-9 w-9 place-items-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="h-4 w-4" /></span><p className="mt-3 text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p></Link>;
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return <div className="rounded-2xl border border-dashed border-border p-7 text-center"><span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-muted text-muted-foreground"><Icon className="h-4 w-4" /></span><p className="mt-3 text-sm font-semibold">{title}</p><p className="mt-1 text-xs text-muted-foreground">{description}</p></div>;
}

function StatusBadge({ status }: { status: ContactMessage["status"] }) {
  const labels: Record<ContactMessage["status"], string> = { unread: "Unread", read: "Read", replied: "Replied", archived: "Archived" };
  return <Badge variant={status === "unread" ? "default" : "secondary"} className="shrink-0 text-[10px]">{labels[status]}</Badge>;
}

function AdminLoading() {
  return <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8"><div className="h-40 animate-pulse rounded-3xl bg-muted" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted" />)}</div><div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]"><div className="h-80 animate-pulse rounded-2xl bg-muted" /><div className="h-80 animate-pulse rounded-2xl bg-muted" /></div></div>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function formatRelativeDate(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function initials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : parts[0]?.slice(0, 2) || "U").toUpperCase();
}
