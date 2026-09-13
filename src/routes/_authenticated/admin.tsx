import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  getAdminOverview,
  getAdminMessages,
  getMyRoles,
  setUserRole,
  updateContactMessageStatus,
} from "@/lib/generators.functions";
import {
  AlertCircle,
  Archive,
  Building2,
  Check,
  Clock3,
  FileText,
  Mail,
  MessageSquare,
  Search,
  Shield,
  Users,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin")({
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

function AdminPage() {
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

  const filteredMessages = useMemo(() => {
    const all = (messagesQ.data?.messages ?? []) as ContactMessage[];
    const query = messageSearch.trim().toLowerCase();
    if (!query) return all;
    return all.filter((m) =>
      [m.name, m.email, m.message, m.status].some((value) =>
        value.toLowerCase().includes(query),
      ),
    );
  }, [messagesQ.data?.messages, messageSearch]);

  const selectedMessage = useMemo(() => {
    const all = (messagesQ.data?.messages ?? []) as ContactMessage[];
    return all.find((message) => message.id === selectedMessageId) ?? filteredMessages[0] ?? null;
  }, [messagesQ.data?.messages, selectedMessageId, filteredMessages]);

  if (rolesQ.isLoading) {
    return <div className="p-8 text-sm text-muted-foreground">Loading admin…</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
            <h1 className="text-lg font-semibold">Admin access required</h1>
            <p className="text-sm text-muted-foreground">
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
      toast.error(e.message ?? "Failed");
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
  const allMessages = (messagesQ.data?.messages ?? []) as ContactMessage[];
  const unreadCount = allMessages.filter((message) => message.status === "unread").length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      <header>
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold md:text-3xl">Admin</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage users, monitor the platform, and respond to website enquiries.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="Users" value={d?.totalUsers ?? "—"} />
        <Stat icon={FileText} label="Generations" value={d?.totalContent ?? "—"} />
        <Stat icon={Building2} label="Brands" value={d?.totalBrands ?? "—"} />
        <Stat icon={MessageSquare} label="Unread messages" value={messagesQ.isLoading ? "—" : unreadCount} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Contact inbox</CardTitle>
          <p className="text-sm text-muted-foreground">
            Messages submitted through the public Contact page appear here automatically.
          </p>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={messageSearch}
                onChange={(e) => setMessageSearch(e.target.value)}
                placeholder="Search messages, names, or emails…"
                className="pl-9"
              />
            </div>
            <Button variant="outline" onClick={() => messagesQ.refetch()} disabled={messagesQ.isFetching}>
              {messagesQ.isFetching ? "Refreshing…" : "Refresh"}
            </Button>
          </div>

          {messagesQ.isLoading ? (
            <div className="rounded-xl border border-border/60 p-8 text-center text-sm text-muted-foreground">
              Loading messages…
            </div>
          ) : messagesQ.isError ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm">
              Could not load the inbox. {messagesQ.error instanceof Error ? messagesQ.error.message : "Please try again."}
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <Mail className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-medium">No messages yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                New enquiries from your website will show up here.
              </p>
            </div>
          ) : (
            <div className="grid overflow-hidden rounded-xl border border-border lg:grid-cols-[360px_1fr]">
              <div className="max-h-[620px] overflow-y-auto divide-y divide-border">
                {filteredMessages.map((message) => (
                  <button
                    key={message.id}
                    type="button"
                    onClick={() => setSelectedMessageId(message.id)}
                    className={`w-full px-4 py-4 text-left transition-colors hover:bg-muted/50 ${
                      selectedMessage?.id === message.id ? "bg-muted/60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={`truncate text-sm ${message.status === "unread" ? "font-bold" : "font-medium"}`}>
                          {message.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{message.email}</p>
                      </div>
                      <StatusBadge status={message.status} />
                    </div>
                    <p className={`mt-2 line-clamp-2 text-sm ${message.status === "unread" ? "text-foreground" : "text-muted-foreground"}`}>
                      {message.message}
                    </p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      {formatDate(message.created_at)}
                    </p>
                  </button>
                ))}
              </div>

              <div className="min-h-[420px] border-t border-border lg:border-l lg:border-t-0">
                {selectedMessage ? (
                  <div className="flex h-full flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-4 p-5">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-semibold">{selectedMessage.name}</h3>
                          <StatusBadge status={selectedMessage.status} />
                        </div>
                        <a className="mt-1 block text-sm text-primary hover:underline" href={`mailto:${selectedMessage.email}`}>
                          {selectedMessage.email}
                        </a>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock3 className="h-3.5 w-3.5" />
                          {formatDate(selectedMessage.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedMessage.status === "unread" && (
                          <Button size="sm" variant="outline" onClick={() => changeMessageStatus(selectedMessage.id, "read")}>
                            <Check className="mr-1.5 h-4 w-4" /> Mark read
                          </Button>
                        )}
                        {selectedMessage.status !== "replied" && selectedMessage.status !== "archived" && (
                          <Button size="sm" onClick={() => changeMessageStatus(selectedMessage.id, "replied")}>
                            Mark replied
                          </Button>
                        )}
                        {selectedMessage.status !== "archived" && (
                          <Button size="sm" variant="ghost" onClick={() => changeMessageStatus(selectedMessage.id, "archived")}>
                            <Archive className="mr-1.5 h-4 w-4" /> Archive
                          </Button>
                        )}
                        {selectedMessage.status === "archived" && (
                          <Button size="sm" variant="outline" onClick={() => changeMessageStatus(selectedMessage.id, "read")}>
                            Restore
                          </Button>
                        )}
                      </div>
                    </div>
                    <Separator />
                    <div className="flex-1 whitespace-pre-wrap p-5 text-sm leading-7 text-foreground">
                      {selectedMessage.message}
                    </div>
                  </div>
                ) : (
                  <div className="grid h-full min-h-[420px] place-items-center p-8 text-center text-sm text-muted-foreground">
                    Select a message to read it.
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Generations by type</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(d?.byType ?? []).length === 0 && <p className="text-sm text-muted-foreground">No generations yet.</p>}
          {(d?.byType ?? []).map((b) => (
            <div key={b.type} className="flex items-center justify-between border-b border-border/50 py-2 text-sm last:border-0">
              <span className="capitalize">{b.type.replace(/_/g, " ")}</span>
              <Badge variant="secondary">{b.count}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Recent users</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(d?.users ?? []).map((u: any) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 py-2 text-sm last:border-0">
              <div>
                <p className="font-medium">{u.full_name || u.email || u.id.slice(0, 8)}</p>
                <p className="text-xs text-muted-foreground">{u.email} {u.business_name ? `• ${u.business_name}` : ""}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => toggleAdmin(u.id, true)}>Make admin</Button>
                <Button size="sm" variant="ghost" onClick={() => toggleAdmin(u.id, false)}>Revoke</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Recent activity</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {(d?.recent ?? []).map((r: any) => (
            <div key={r.id} className="flex items-center justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
              <span className="capitalize text-muted-foreground">{r.generator_type.replace(/_/g, " ")}</span>
              <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ status }: { status: ContactMessage["status"] }) {
  const labels: Record<ContactMessage["status"], string> = {
    unread: "Unread",
    read: "Read",
    replied: "Replied",
    archived: "Archived",
  };

  return (
    <Badge variant={status === "unread" ? "default" : "secondary"} className="shrink-0 text-[10px]">
      {labels[status]}
    </Badge>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: any }) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-bold">{value}</p>
        </div>
        <Icon className="h-6 w-6 text-primary" />
      </CardContent>
    </Card>
  );
}
