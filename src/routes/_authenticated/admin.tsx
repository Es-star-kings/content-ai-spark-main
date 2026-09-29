import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import type React from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  getAdminBlogPosts,
  getAdminBlogAnalytics,
  saveBlogPost,
  deleteBlogPost,
} from "@/lib/generators.functions";

import {
  Activity,
  Archive,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Inbox,
  Mail,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";

import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { calculateReadTime, slugify, BLOG_CATEGORIES } from "@/lib/blog";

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

  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null,
  );
  const [messageSearch, setMessageSearch] = useState("");

  const rolesQ = useQuery({
    queryKey: ["my-roles"],
    queryFn: () => roles(),
  });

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

  const filteredMessages = useMemo(() => {
    const query = messageSearch.trim().toLowerCase();

    if (!query) return allMessages;

    return allMessages.filter((message) =>
      [message.name, message.email, message.message, message.status].some(
        (value) => value.toLowerCase().includes(query),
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
    return (
      <div className="min-h-[70vh] grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading admin dashboard...
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card className="border-border/60 shadow-sm">
          <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-muted">
              <Shield className="h-7 w-7 text-muted-foreground" />
            </div>

            <div>
              <h1 className="text-xl font-semibold">Admin access required</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Your account does not currently have administrator access.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  async function toggleAdmin(userId: string, makeAdmin: boolean) {
    try {
      await grant({
        data: {
          user_id: userId,
          role: "admin",
          grant: makeAdmin,
        },
      });

      toast.success(makeAdmin ? "Admin access granted" : "Admin access revoked");

      await dataQ.refetch();
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update role");
    }
  }

  async function changeMessageStatus(
    id: string,
    status: ContactMessage["status"],
  ) {
    try {
      await updateMessage({
        data: {
          id,
          status,
        },
      });

      await messagesQ.refetch();

      toast.success(
        status === "archived"
          ? "Message archived"
          : `Message marked ${status}`,
      );
    } catch (e: any) {
      toast.error(e?.message ?? "Could not update message");
    }
  }

  const d = dataQ.data;

  const unreadCount = allMessages.filter(
    (message) => message.status === "unread",
  ).length;

  const repliedCount = allMessages.filter(
    (message) => message.status === "replied",
  ).length;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8 md:py-8">

        {/* ========================================================= */}
        {/* HEADER */}
        {/* ========================================================= */}

        <header className="mb-8">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <Shield className="h-4 w-4" />
                </div>

                <Badge
                  variant="secondary"
                  className="rounded-full px-3 text-[11px]"
                >
                  ADMIN CONSOLE
                </Badge>
              </div>

              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                Dashboard
              </h1>

              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                Monitor Content Naija AI, manage users and stay on top of
                customer enquiries.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => {
                  dataQ.refetch();
                  messagesQ.refetch();
                }}
                disabled={dataQ.isFetching || messagesQ.isFetching}
              >
                <RefreshCw
                  className={`h-4 w-4 ${
                    dataQ.isFetching || messagesQ.isFetching
                      ? "animate-spin"
                      : ""
                  }`}
                />
                Refresh
              </Button>

              <Button size="sm" className="gap-2">
                <Bell className="h-4 w-4" />
                Notifications
              </Button>
            </div>
          </div>
        </header>

        {/* ========================================================= */}
        {/* KPI GRID */}
        {/* ========================================================= */}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardStat
            icon={Users}
            label="Total users"
            value={d?.totalUsers ?? "—"}
            description="Registered accounts"
            trend="Platform reach"
          />

          <DashboardStat
            icon={Sparkles}
            label="AI generations"
            value={d?.totalContent ?? "—"}
            description="Content created"
            trend="AI activity"
          />

          <DashboardStat
            icon={Building2}
            label="Brand profiles"
            value={d?.totalBrands ?? "—"}
            description="Active brand setups"
            trend="Brand growth"
          />

          <DashboardStat
            icon={Inbox}
            label="Unread inbox"
            value={messagesQ.isLoading ? "—" : unreadCount}
            description={`${repliedCount} replied messages`}
            trend="Needs attention"
            highlight={unreadCount > 0}
          />
        </section>

        {/* ========================================================= */}
        {/* PLATFORM OVERVIEW */}
        {/* ========================================================= */}

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">

          <Card className="overflow-hidden border-border/60">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/50">
              <div>
                <CardTitle className="text-base">
                  Platform overview
                </CardTitle>

                <p className="mt-1 text-xs text-muted-foreground">
                  Current Content Naija AI activity
                </p>
              </div>

              <div className="rounded-lg bg-muted p-2">
                <BarChart3 className="h-4 w-4" />
              </div>
            </CardHeader>

            <CardContent className="p-6">
              <div className="grid gap-6 sm:grid-cols-3">
                <OverviewMetric
                  icon={Users}
                  label="Users"
                  value={d?.totalUsers ?? "—"}
                />

                <OverviewMetric
                  icon={Sparkles}
                  label="Generations"
                  value={d?.totalContent ?? "—"}
                />

                <OverviewMetric
                  icon={Building2}
                  label="Brands"
                  value={d?.totalBrands ?? "—"}
                />
              </div>

              <Separator className="my-6" />

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">
                    Platform status
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Core admin services are available.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span className="text-sm font-medium">
                    Operational
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    Inbox summary
                  </CardTitle>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Customer communication
                  </p>
                </div>

                <MessageSquare className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>

            <CardContent>
              <div className="space-y-4">
                <InboxMetric
                  label="Unread"
                  value={unreadCount}
                  icon={Mail}
                  active={unreadCount > 0}
                />

                <InboxMetric
                  label="Replied"
                  value={repliedCount}
                  icon={Check}
                />

                <InboxMetric
                  label="Total messages"
                  value={allMessages.length}
                  icon={MessageSquare}
                />
              </div>
            </CardContent>
          </Card>
        </section>

        {/* ========================================================= */}
        {/* CONTACT INBOX */}
        {/* ========================================================= */}

        <section className="mt-6">
          <Card className="overflow-hidden border-border/60">

            <CardHeader className="border-b border-border/50">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">
                      Contact inbox
                    </CardTitle>

                    {unreadCount > 0 && (
                      <Badge className="rounded-full">
                        {unreadCount} new
                      </Badge>
                    )}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Manage enquiries submitted through your website.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative w-full md:w-[280px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                    <Input
                      value={messageSearch}
                      onChange={(e) => setMessageSearch(e.target.value)}
                      placeholder="Search inbox..."
                      className="h-9 pl-9"
                    />
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => messagesQ.refetch()}
                    disabled={messagesQ.isFetching}
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${
                        messagesQ.isFetching ? "animate-spin" : ""
                      }`}
                    />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">

              {messagesQ.isLoading ? (
                <InboxLoading />
              ) : messagesQ.isError ? (
                <InboxError
                  message={
                    messagesQ.error instanceof Error
                      ? messagesQ.error.message
                      : "Please try again."
                  }
                />
              ) : filteredMessages.length === 0 ? (
                <InboxEmpty />
              ) : (
                <div className="grid min-h-[600px] lg:grid-cols-[380px_1fr]">

                  {/* MESSAGE LIST */}

                  <div className="max-h-[650px] overflow-y-auto border-b border-border lg:border-b-0 lg:border-r">

                    {filteredMessages.map((message) => (
                      <button
                        key={message.id}
                        type="button"
                        onClick={() =>
                          setSelectedMessageId(message.id)
                        }
                        className={`w-full border-b border-border/60 p-4 text-left transition-colors hover:bg-muted/50 ${
                          selectedMessage?.id === message.id
                            ? "bg-muted/60"
                            : ""
                        }`}
                      >
                        <div className="flex items-start gap-3">

                          <div
                            className={`mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full ${
                              message.status === "unread"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {message.status === "unread" ? (
                              <Mail className="h-4 w-4" />
                            ) : (
                              <UserCheck className="h-4 w-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">

                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`truncate text-sm ${
                                  message.status === "unread"
                                    ? "font-bold"
                                    : "font-medium"
                                }`}
                              >
                                {message.name}
                              </p>

                              <StatusBadge status={message.status} />
                            </div>

                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {message.email}
                            </p>

                            <p
                              className={`mt-2 line-clamp-2 text-xs leading-5 ${
                                message.status === "unread"
                                  ? "text-foreground"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {message.message}
                            </p>

                            <p className="mt-2 text-[10px] text-muted-foreground">
                              {formatDate(message.created_at)}
                            </p>

                          </div>
                        </div>
                      </button>
                    ))}

                  </div>

                  {/* MESSAGE VIEW */}

                  <div className="min-w-0">

                    {selectedMessage ? (
                      <div className="flex h-full min-h-[600px] flex-col">

                        <div className="p-6">

                          <div className="flex flex-col justify-between gap-5 md:flex-row">

                            <div className="flex gap-4">

                              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted text-lg font-semibold">
                                {selectedMessage.name
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-semibold">
                                    {selectedMessage.name}
                                  </h3>

                                  <StatusBadge
                                    status={selectedMessage.status}
                                  />
                                </div>

                                <a
                                  href={`mailto:${selectedMessage.email}`}
                                  className="mt-1 block text-sm text-primary hover:underline"
                                >
                                  {selectedMessage.email}
                                </a>

                                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <Clock3 className="h-3.5 w-3.5" />
                                  {formatDate(
                                    selectedMessage.created_at,
                                  )}
                                </p>
                              </div>

                            </div>

                            <div className="flex flex-wrap gap-2">

                              {selectedMessage.status === "unread" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    changeMessageStatus(
                                      selectedMessage.id,
                                      "read",
                                    )
                                  }
                                >
                                  <Check className="mr-1.5 h-4 w-4" />
                                  Mark read
                                </Button>
                              )}

                              {selectedMessage.status !== "replied" &&
                                selectedMessage.status !== "archived" && (
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      changeMessageStatus(
                                        selectedMessage.id,
                                        "replied",
                                      )
                                    }
                                  >
                                    <Check className="mr-1.5 h-4 w-4" />
                                    Mark replied
                                  </Button>
                                )}

                              {selectedMessage.status !== "archived" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    changeMessageStatus(
                                      selectedMessage.id,
                                      "archived",
                                    )
                                  }
                                >
                                  <Archive className="mr-1.5 h-4 w-4" />
                                  Archive
                                </Button>
                              )}

                              {selectedMessage.status === "archived" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    changeMessageStatus(
                                      selectedMessage.id,
                                      "read",
                                    )
                                  }
                                >
                                  Restore
                                </Button>
                              )}

                            </div>
                          </div>
                        </div>

                        <Separator />

                        <div className="flex-1 p-6">
                          <div className="max-w-3xl whitespace-pre-wrap text-sm leading-7 text-foreground">
                            {selectedMessage.message}
                          </div>
                        </div>

                        <Separator />

                        <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 p-4">

                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Activity className="h-3.5 w-3.5" />
                            Contact enquiry
                          </div>

                          <Button
                            size="sm"
                            variant="outline"
                            asChild
                          >
                            <a
                              href={`mailto:${selectedMessage.email}?subject=Re: Content Naija AI enquiry`}
                            >
                              <Mail className="mr-2 h-4 w-4" />
                              Reply by email
                            </a>
                          </Button>

                        </div>
                      </div>
                    ) : (
                      <div className="grid h-full min-h-[600px] place-items-center p-8 text-center">

                        <div>
                          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-muted">
                            <Mail className="h-6 w-6 text-muted-foreground" />
                          </div>

                          <p className="mt-4 font-medium">
                            Select a message
                          </p>

                          <p className="mt-1 text-sm text-muted-foreground">
                            Choose an enquiry from the inbox to read it.
                          </p>
                        </div>

                      </div>
                    )}

                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* ========================================================= */}
        {/* LOWER DASHBOARD */}
        {/* ========================================================= */}

        <section className="mt-6 grid gap-6 xl:grid-cols-2">

          {/* GENERATIONS */}

          <Card className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Generations by type
                </CardTitle>

                <p className="mt-1 text-xs text-muted-foreground">
                  What users are creating with the platform.
                </p>
              </div>

              <Sparkles className="h-5 w-5 text-muted-foreground" />
            </CardHeader>

            <CardContent>
              {(d?.byType ?? []).length === 0 ? (
                <EmptySmall text="No generations yet." />
              ) : (
                <div className="space-y-1">
                  {(d?.byType ?? []).map((item) => (
                    <div
                      key={item.type}
                      className="group flex items-center justify-between rounded-lg px-3 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-8 w-8 place-items-center rounded-lg bg-muted">
                          <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>

                        <span className="text-sm capitalize">
                          {item.type.replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <Badge variant="secondary">
                          {item.count}
                        </Badge>

                        <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* RECENT ACTIVITY */}

          <Card className="border-border/60">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Recent activity
                </CardTitle>

                <p className="mt-1 text-xs text-muted-foreground">
                  Latest content generation events.
                </p>
              </div>

              <TrendingUp className="h-5 w-5 text-muted-foreground" />
            </CardHeader>

            <CardContent>
              {(d?.recent ?? []).length === 0 ? (
                <EmptySmall text="No recent activity." />
              ) : (
                <div className="space-y-1">
                  {(d?.recent ?? []).map((item: any) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-lg px-3 py-3 hover:bg-muted/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-muted">
                          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>

                        <span className="truncate text-sm capitalize">
                          {item.generator_type.replace(/_/g, " ")}
                        </span>
                      </div>

                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {formatDate(item.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* ========================================================= */}
        {/* RECENT USERS */}
        {/* ========================================================= */}

        <section className="mt-6">
          <Card className="border-border/60">

            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">
                  Recent users
                </CardTitle>

                <p className="mt-1 text-xs text-muted-foreground">
                  Manage administrator access.
                </p>
              </div>

              <Users className="h-5 w-5 text-muted-foreground" />
            </CardHeader>

            <CardContent className="p-0">

              {(d?.users ?? []).length === 0 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No users found.
                </div>
              ) : (
                <div className="divide-y divide-border">

                  {(d?.users ?? []).map((user: any) => (
                    <div
                      key={user.id}
                      className="flex flex-col gap-4 px-6 py-4 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                    >

                      <div className="flex min-w-0 items-center gap-3">

                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted font-medium">
                          {(user.full_name || user.email || "?")
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {user.full_name ||
                              user.email ||
                              user.id.slice(0, 8)}
                          </p>

                          <p className="truncate text-xs text-muted-foreground">
                            {user.email}
                            {user.business_name
                              ? ` • ${user.business_name}`
                              : ""}
                          </p>
                        </div>

                      </div>

                      <div className="flex items-center gap-2">

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            toggleAdmin(user.id, true)
                          }
                        >
                          <Shield className="mr-1.5 h-3.5 w-3.5" />
                          Make admin
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            toggleAdmin(user.id, false)
                          }
                        >
                          Revoke
                        </Button>

                        <Button
                          size="icon"
                          variant="ghost"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>

                      </div>
                    </div>
                  ))}

                </div>
              )}

            </CardContent>
          </Card>
        </section>

        <BlogCmsSection />

        {/* FOOTER */}

        <div className="flex items-center justify-between py-8 text-xs text-muted-foreground">
          <span>Content Naija AI Admin</span>

          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            System operational
          </span>
        </div>
        <Outlet />
      </div>
    </div>
  );
}

/* ============================================================= */
/* COMPONENTS */
/* ============================================================= */

function DashboardStat({
  icon: Icon,
  label,
  value,
  description,
  trend,
  highlight = false,
}: {
  icon: any;
  label: string;
  value: any;
  description: string;
  trend: string;
  highlight?: boolean;
}) {
  return (
    <Card
      className={`border-border/60 transition-all hover:-translate-y-0.5 hover:shadow-md ${
        highlight ? "border-primary/40" : ""
      }`}
    >
      <CardContent className="p-5">

        <div className="flex items-start justify-between">

          <div className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
            <Icon className="h-5 w-5 text-primary" />
          </div>

          <ArrowUpRight className="h-4 w-4 text-muted-foreground" />

        </div>

        <div className="mt-5">
          <p className="text-xs font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-1 text-3xl font-bold tracking-tight">
            {value}
          </p>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {description}
            </span>

            <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              {trend}
            </span>
          </div>
        </div>

      </CardContent>
    </Card>
  );
}

function OverviewMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: any;
  label: string;
  value: any;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>

      <p className="mt-2 text-2xl font-bold">
        {value}
      </p>
    </div>
  );
}

function InboxMetric({
  icon: Icon,
  label,
  value,
  active = false,
}: {
  icon: any;
  label: string;
  value: number;
  active?: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border/60 p-4">

      <div className="flex items-center gap-3">

        <div className="grid h-9 w-9 place-items-center rounded-lg bg-muted">
          <Icon className="h-4 w-4" />
        </div>

        <span className="text-sm font-medium">
          {label}
        </span>

      </div>

      <span
        className={`text-lg font-bold ${
          active ? "text-primary" : ""
        }`}
      >
        {value}
      </span>

    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: ContactMessage["status"];
}) {
  const labels: Record<ContactMessage["status"], string> = {
    unread: "Unread",
    read: "Read",
    replied: "Replied",
    archived: "Archived",
  };

  return (
    <Badge
      variant={status === "unread" ? "default" : "secondary"}
      className="shrink-0 rounded-full px-2 text-[10px]"
    >
      {labels[status]}
    </Badge>
  );
}

function InboxLoading() {
  return (
    <div className="grid min-h-[500px] place-items-center">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        Loading inbox...
      </div>
    </div>
  );
}

function InboxError({ message }: { message: string }) {
  return (
    <div className="grid min-h-[400px] place-items-center p-8 text-center">
      <div>
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-destructive/10">
          <Mail className="h-5 w-5 text-destructive" />
        </div>

        <p className="mt-4 font-medium">
          Could not load inbox
        </p>

        <p className="mt-1 text-sm text-muted-foreground">
          {message}
        </p>
      </div>
    </div>
  );
}

function InboxEmpty() {
  return (
    <div className="grid min-h-[500px] place-items-center p-8 text-center">
      <div>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-muted">
          <Inbox className="h-6 w-6 text-muted-foreground" />
        </div>

        <p className="mt-4 font-medium">
          Your inbox is empty
        </p>

        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          New enquiries submitted through the public Contact page
          will appear here.
        </p>
      </div>
    </div>
  );
}

function EmptySmall({ text }: { text: string }) {
  return (
    <div className="py-10 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function BlogCmsSection() {
  const list = useServerFn(getAdminBlogPosts);
  const analytics = useServerFn(getAdminBlogAnalytics);
  const save = useServerFn(saveBlogPost);
  const remove = useServerFn(deleteBlogPost);
  const postsQ = useQuery({ queryKey: ["admin-blog-posts"], queryFn: () => list(), retry: false });
  const analyticsQ = useQuery({ queryKey: ["admin-blog-analytics"], queryFn: () => analytics(), retry: false });
  const [editingId, setEditingId] = useState<string | undefined>();
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState(BLOG_CATEGORIES[0]);
  const [tags, setTags] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [author, setAuthor] = useState("Team ContentNaija");
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);

  const posts = (postsQ.data?.posts ?? []) as any[];
  const categories = Array.from(new Set([...BLOG_CATEGORIES, ...posts.map((p) => p.category)]));

  const reset = () => { setEditingId(undefined); setTitle(""); setSlug(""); setDescription(""); setContent(""); setCategory(BLOG_CATEGORIES[0]); setTags(""); setCoverUrl(""); setAuthor("Team ContentNaija"); setStatus("draft"); setFeatured(false); };
  const edit = (p: any) => { setEditingId(p.id); setTitle(p.title); setSlug(p.slug); setDescription(p.description); setContent(p.content); setCategory(p.category); setTags((p.tags ?? []).join(", ")); setCoverUrl(p.cover_url ?? ""); setAuthor(p.author); setStatus(p.status); setFeatured(!!p.featured); };

  const submit = async () => {
    if (!title.trim() || !content.trim()) { toast.error("Title and content are required"); return; }
    setSaving(true);
    try {
      await save({ data: { id: editingId, slug: slugify(slug || title), title: title.trim(), description: description.trim(), content: content.trim(), cover_url: coverUrl.trim() || null, author: author.trim() || "Team ContentNaija", category, tags: tags.split(",").map((x) => x.trim()).filter(Boolean), status, featured, read_min: calculateReadTime(content) } });
      toast.success(status === "published" ? "Article published" : "Draft saved"); reset(); await postsQ.refetch(); await analyticsQ.refetch();
    } catch (e: any) { toast.error(e?.message ?? "Could not save article"); } finally { setSaving(false); }
  };

  const destroy = async (id: string) => {
    if (!window.confirm("Delete this article permanently?")) return;
    try { await remove({ data: { id } }); toast.success("Article deleted"); if (editingId === id) reset(); await postsQ.refetch(); await analyticsQ.refetch(); } catch (e: any) { toast.error(e?.message ?? "Could not delete article"); }
  };

  return <section className="mt-6" id="blog-cms">
    <Card className="overflow-hidden border-border/60">
      <CardHeader className="border-b border-border/50">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><CardTitle className="text-base">Blog CMS</CardTitle><p className="mt-1 text-xs text-muted-foreground">Create, edit, publish and track your public articles.</p></div><div className="flex gap-2"><Badge variant="secondary">{analyticsQ.data?.publishedPosts ?? 0} published</Badge><Badge variant="outline">{analyticsQ.data?.totalViews ?? 0} views</Badge><Button size="sm" variant="outline" onClick={reset}>New article</Button></div></div>
      </CardHeader>
      <CardContent className="grid gap-6 p-6 xl:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2"><BlogField label="Title"><Input value={title} onChange={(e) => { setTitle(e.target.value); if (!editingId && !slug) setSlug(slugify(e.target.value)); }} placeholder="10 WhatsApp marketing ideas for Nigerian SMEs" /></BlogField><BlogField label="Slug"><Input value={slug} onChange={(e) => setSlug(slugify(e.target.value))} placeholder="whatsapp-marketing-ideas" /></BlogField></div>
          <BlogField label="Description"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-20" placeholder="Short SEO/social description..." /></BlogField>
          <div className="grid gap-4 sm:grid-cols-2"><BlogField label="Category"><select value={category} onChange={(e) => setCategory(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="">Select category</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></BlogField><BlogField label="Tags"><Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="WhatsApp, Growth, AI" /></BlogField></div>
          <div className="grid gap-4 sm:grid-cols-2"><BlogField label="Author"><Input value={author} onChange={(e) => setAuthor(e.target.value)} /></BlogField><BlogField label="Cover image URL"><Input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="https://..." /></BlogField></div>
          <BlogField label="Article content"><Textarea value={content} onChange={(e) => setContent(e.target.value)} className="min-h-[300px] font-mono text-sm" placeholder="# Article title\n\nWrite in simple Markdown..." /></BlogField>
          <div className="flex flex-wrap items-center gap-5 rounded-xl border border-border bg-muted/20 p-4"><label className="flex items-center gap-2 text-sm"><Checkbox checked={featured} onCheckedChange={(v) => setFeatured(v === true)} /> Featured</label><label className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Status</span><select value={status} onChange={(e) => setStatus(e.target.value as "draft" | "published")} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="draft">Draft</option><option value="published">Published</option></select></label><span className="text-xs text-muted-foreground">Reading time: {calculateReadTime(content)} min</span></div>
          <div className="flex gap-2"><Button onClick={submit} disabled={saving}>{saving ? "Saving..." : status === "published" ? "Publish article" : "Save draft"}</Button>{editingId && <Button variant="outline" onClick={reset}>Cancel</Button>}</div>
        </div>
        <div className="space-y-4"><div className="rounded-xl border border-border bg-muted/20 p-4"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Most read</p><div className="mt-3 space-y-3">{(analyticsQ.data?.topPosts ?? []).slice(0, 5).map((p: any, i: number) => <div key={p.id} className="flex items-center justify-between gap-3"><p className="min-w-0 truncate text-sm"><span className="mr-2 text-muted-foreground">{i + 1}.</span>{p.title}</p><span className="shrink-0 text-xs font-semibold">{p.views_count}</span></div>)}{!analyticsQ.data?.topPosts?.length && <p className="text-sm text-muted-foreground">Publish an article to start collecting analytics.</p>}</div></div><div className="overflow-hidden rounded-xl border border-border"><div className="border-b border-border bg-muted/20 px-4 py-3 text-sm font-semibold">All articles</div>{posts.length ? posts.map((p: any) => <div key={p.id} className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-medium">{p.title}</p><p className="text-xs text-muted-foreground">{p.category} • {p.status} • {p.views_count} views</p></div><div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => edit(p)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => destroy(p.id)} className="text-destructive">Delete</Button></div></div>) : <div className="p-6 text-center text-sm text-muted-foreground">No articles.</div>}</div></div>
      </CardContent>
    </Card>
  </section>;
}

function BlogField({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block space-y-1.5"><span className="text-xs font-semibold text-muted-foreground">{label}</span>{children}</label>; }
