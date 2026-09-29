import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { MarketingShell, CtaStrip } from "@/components/marketing/MarketingShell";
import { fetchPublishedBlogPost, fetchPublishedBlogPosts, incrementBlogView } from "@/lib/blog";
import { renderMarkdown } from "@/lib/content-data";
import { ArrowLeft, Calendar, Clock, User, Share2, Copy, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const post = await fetchPublishedBlogPost(params.slug);
    if (!post) throw notFound();
    const all = await fetchPublishedBlogPosts();
    return { post, related: all.filter((p) => p.id !== post.id && (p.category === post.category || p.tags.some((t) => post.tags.includes(t)))).slice(0, 3) };
  },
  head: ({ loaderData }) => {
    const post = loaderData?.post;
    if (!post) return { meta: [{ title: "Not found — ContentNaija AI" }] };
    return {
      meta: [
        { title: `${post.title} — ContentNaija AI` },
        { name: "description", content: post.description },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.description },
        { property: "og:image", content: post.cover_url ?? "https://content-ai-spark-main.vercel.app/favicon.ico" },
        { property: "og:type", content: "article" },
        { property: "article:published_time", content: post.published_at ?? post.created_at },
        { property: "article:author", content: post.author },
      ],
    };
  },
  notFoundComponent: () => <MarketingShell><div className="mx-auto max-w-2xl px-4 py-24 text-center"><h1 className="text-2xl font-bold">Post not found</h1><p className="mt-2 text-muted-foreground">The article you're looking for isn't here.</p><Link to="/blog" className="mt-6 inline-block text-primary hover:underline">Back to blog</Link></div></MarketingShell>,
  component: BlogPostPage,
});

function BlogPostPage() {
  const { post, related } = Route.useLoaderData();
  const [copied, setCopied] = useState(false);
  const html = renderMarkdown(post.content);

  useEffect(() => { incrementBlogView(post.id); }, [post.id]);

  const headings = useMemo(() => Array.from(post.content.matchAll(/^##\s+(.+)$/gm)).map((m) => m[1]), [post.content]);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) await navigator.share({ title: post.title, text: post.description, url });
    else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); toast.success("Article link copied"); }
  };
  const copyLink = async () => { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 1600); toast.success("Article link copied"); };

  return <MarketingShell>
    <article className="mx-auto max-w-4xl px-4 pb-12 pt-12 sm:px-6 sm:pt-20">
      <Link to="/blog" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" /> All posts</Link>
      {post.cover_url && <img src={post.cover_url} alt="" className="mt-6 max-h-[420px] w-full rounded-3xl border border-border object-cover shadow-elegant" />}
      <div className="mt-6 flex flex-wrap gap-1.5"><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{post.category}</span>{post.tags.map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{t}</span>)}</div>
      <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">{post.title}</h1>
      <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">{post.description}</p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-y border-border py-4 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4"><span className="flex items-center gap-1"><User className="h-3 w-3" /> {post.author}</span><span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(post.published_at ?? post.created_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {post.read_min} min read</span><span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {post.views_count + 1} views</span></div>
        <div className="flex gap-2"><Button variant="outline" size="sm" onClick={share} className="gap-2"><Share2 className="h-3.5 w-3.5" /> Share</Button><Button variant="outline" size="sm" onClick={copyLink} className="gap-2"><Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy link"}</Button></div>
      </div>
      {headings.length > 0 && <aside className="mt-8 rounded-2xl border border-border bg-muted/30 p-5"><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">In this article</p><ul className="mt-3 space-y-2 text-sm">{headings.map((h) => <li key={h}><span className="text-muted-foreground">•</span> {h}</li>)}</ul></aside>}
      <div className="prose prose-neutral mt-10 max-w-none text-foreground [&>h1]:mt-8 [&>h1]:text-3xl [&>h1]:font-bold [&>h2]:mt-8 [&>h2]:text-2xl [&>h2]:font-bold [&>h3]:mt-6 [&>h3]:text-lg [&>h3]:font-semibold [&>p]:mt-4 [&>p]:leading-relaxed [&>ul]:mt-3 [&>ul]:ml-6 [&>ul]:list-disc [&>ul]:space-y-1" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
    {related.length > 0 && <section className="border-t border-border bg-muted/30 py-12"><div className="mx-auto max-w-5xl px-4 sm:px-6"><h2 className="text-lg font-semibold">Keep reading</h2><div className="mt-6 grid gap-4 md:grid-cols-3">{related.map((r) => <Link key={r.id} to="/blog/$slug" params={{ slug: r.slug }} className="rounded-xl border border-border bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary"><p className="font-semibold">{r.title}</p><p className="mt-1 text-sm text-muted-foreground line-clamp-2">{r.description}</p></Link>)}</div></div></section>}
    <CtaStrip />
  </MarketingShell>;
}
