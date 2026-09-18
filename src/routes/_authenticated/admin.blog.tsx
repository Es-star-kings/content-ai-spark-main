import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Archive,
  BookOpen,
  CheckCircle2,
  FilePlus2,
  FileText,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import {
  deleteBlogPost,
  getAdminBlogPosts,
  getMyRoles,
} from "@/lib/generators.functions";

export const Route = createFileRoute("/_authenticated/admin/blog")({
  component: AdminBlogPage,
});

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  cover_image: string | null;
  category: string | null;
  tags: string[];
  author_id: string | null;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function AdminBlogPage() {
  const getMyRolesFn = useServerFn(getMyRoles);
  const getPostsFn = useServerFn(getAdminBlogPosts);
  const deletePostFn = useServerFn(deleteBlogPost);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "draft" | "published"
  >("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: () => getMyRolesFn(),
  });

  const postsQuery = useQuery({
    queryKey: ["admin", "blog-posts"],
    queryFn: () => getPostsFn(),
    enabled: rolesQuery.data?.roles?.includes("admin") === true,
    retry: false,
  });

  const isAdmin = rolesQuery.data?.roles?.includes("admin") === true;

  const posts = (postsQuery.data ?? []) as BlogPost[];

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return posts.filter((post) => {
      const matchesStatus =
        statusFilter === "all" || post.status === statusFilter;

      if (!matchesStatus) return false;

      if (!query) return true;

      return [
        post.title,
        post.slug,
        post.excerpt ?? "",
        post.category ?? "",
        ...(post.tags ?? []),
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [posts, search, statusFilter]);

  const stats = useMemo(() => {
    const published = posts.filter(
      (post) => post.status === "published",
    ).length;

    const drafts = posts.filter((post) => post.status === "draft").length;

    return {
      total: posts.length,
      published,
      drafts,
    };
  }, [posts]);

  async function handleDelete(post: BlogPost) {
    const confirmed = window.confirm(
      `Delete "${post.title}"?\n\nThis action cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      setDeletingId(post.id);

      await deletePostFn({
        data: {
          id: post.id,
        },
      });

      toast.success("Blog post deleted");

      await postsQuery.refetch();
    } catch (error: any) {
      toast.error(error?.message ?? "Failed to delete blog post");
    } finally {
      setDeletingId(null);
    }
  }

  if (rolesQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Checking administrator access…
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-muted">
              <XCircle className="h-6 w-6 text-muted-foreground" />
            </div>

            <h1 className="text-xl font-semibold">Access denied</h1>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Administrator access is required to manage blog posts.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (postsQuery.isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading blog posts…
        </div>
      </div>
    );
  }

  if (postsQuery.isError) {
    return (
      <div className="space-y-6 p-6 lg:p-8">
        <Card>
          <CardContent className="p-8">
            <h1 className="text-xl font-semibold">
              Unable to load blog posts
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {postsQuery.error instanceof Error
                ? postsQuery.error.message
                : "Something went wrong while loading the blog."}
            </p>

            <Button
              className="mt-5"
              onClick={() => postsQuery.refetch()}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1500px] space-y-8 p-6 lg:p-8">

        {/* Header */}
        <header>
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                  <BookOpen className="h-4 w-4" />
                </div>

                <Badge
                  variant="secondary"
                  className="rounded-full px-3 text-[11px]"
                >
                  ADMIN BLOG
                </Badge>
              </div>

              <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                Blog
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Create, edit and publish Content Naija AI articles,
                announcements and marketing resources.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => postsQuery.refetch()}
                disabled={postsQuery.isFetching}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${
                    postsQuery.isFetching ? "animate-spin" : ""
                  }`}
                />
                Refresh
              </Button>

              <Button asChild>
                <Link to="/admin/blog/new">
                  <FilePlus2 className="mr-2 h-4 w-4" />
                  New post
                </Link>
              </Button>
            </div>
          </div>
        </header>

        {/* Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            title="Total posts"
            value={stats.total}
            description="All blog posts"
            icon={FileText}
          />

          <MetricCard
            title="Published"
            value={stats.published}
            description="Visible on the public blog"
            icon={CheckCircle2}
          />

          <MetricCard
            title="Drafts"
            value={stats.drafts}
            description="Not publicly visible"
            icon={Archive}
          />
        </div>

        {/* Posts */}
        <Card className="overflow-hidden">
          <CardHeader className="border-b">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>All posts</CardTitle>

                <p className="mt-1 text-sm text-muted-foreground">
                  Manage your blog content and publishing status.
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative min-w-0 sm:w-72">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search posts…"
                    className="pl-9"
                  />
                </div>

                <div className="flex rounded-lg border bg-muted/30 p-1">
                  <FilterButton
                    active={statusFilter === "all"}
                    onClick={() => setStatusFilter("all")}
                  >
                    All
                  </FilterButton>

                  <FilterButton
                    active={statusFilter === "published"}
                    onClick={() => setStatusFilter("published")}
                  >
                    Published
                  </FilterButton>

                  <FilterButton
                    active={statusFilter === "draft"}
                    onClick={() => setStatusFilter("draft")}
                  >
                    Drafts
                  </FilterButton>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {filteredPosts.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center px-6 py-16 text-center">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-muted">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                </div>

                <h3 className="mt-4 font-semibold">
                  {posts.length === 0
                    ? "No blog posts yet"
                    : "No matching posts"}
                </h3>

                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  {posts.length === 0
                    ? "Create your first article to start building the Content Naija AI blog."
                    : "Try changing your search or status filter."}
                </p>

                {posts.length === 0 && (
                  <Button asChild className="mt-5">
                    <Link to="/admin/blog/new">
                      <FilePlus2 className="mr-2 h-4 w-4" />
                      Create your first post
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y">
                {filteredPosts.map((post) => (
                  <article
                    key={post.id}
                    className="group flex flex-col gap-5 p-5 transition-colors hover:bg-muted/30 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            post.status === "published"
                              ? "default"
                              : "secondary"
                          }
                          className="rounded-full"
                        >
                          {post.status === "published"
                            ? "Published"
                            : "Draft"}
                        </Badge>

                        {post.category && (
                          <span className="text-xs text-muted-foreground">
                            {post.category}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 truncate text-base font-semibold md:text-lg">
                        {post.title}
                      </h2>

                      {post.excerpt && (
                        <p className="mt-1 line-clamp-2 max-w-3xl text-sm text-muted-foreground">
                          {post.excerpt}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          /blog/{post.slug}
                        </span>

                        <span>
                          Updated {formatDate(post.updated_at)}
                        </span>

                        {post.published_at && (
                          <span>
                            Published {formatDate(post.published_at)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                      >
                        <Link
                          to="/admin/blog/$postId"
                          params={{ postId: post.id }}
                        >
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </Link>
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleDelete(post)}
                        disabled={deletingId === post.id}
                        aria-label={`Delete ${post.title}`}
                      >
                        {deletingId === post.id ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string;
  value: number;
  description: string;
  icon: typeof FileText;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">
              {title}
            </p>

            <p className="mt-2 text-3xl font-bold tracking-tight">
              {value.toLocaleString("en-NG")}
            </p>

            <p className="mt-1 text-xs text-muted-foreground">
              {description}
            </p>
          </div>

          <div className="grid h-10 w-10 place-items-center rounded-xl bg-muted">
            <Icon className="h-5 w-5 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}