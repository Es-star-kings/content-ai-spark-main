import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingShell, CtaStrip } from "@/components/marketing/MarketingShell";
import { fetchPublishedBlogPosts, type PublicBlogPost } from "@/lib/blog";
import { Calendar, Clock, Search, ArrowRight, Eye } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/blog")({
  loader: () => fetchPublishedBlogPosts(),
  head: () => ({
    meta: [
      { title: "Blog — ContentNaija AI" },
      { name: "description", content: "Playbooks, templates and practical AI marketing ideas for Nigerian small businesses." },
      { property: "og:title", content: "Blog — ContentNaija AI" },
      { property: "og:description", content: "AI marketing playbooks for Nigerian brands." },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://content-ai-spark-main.vercel.app/blog" }],
  }),
  component: BlogListPage,
});

function BlogListPage() {
  const posts = Route.useLoaderData() as PublicBlogPost[];
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState("All");

  const tags = useMemo(() => ["All", ...Array.from(new Set(posts.flatMap((p) => p.tags)))], [posts]);
  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesTag = activeTag === "All" || post.tags.includes(activeTag) || post.category === activeTag;
      const haystack = `${post.title} ${post.description} ${post.tags.join(" ")} ${post.category}`.toLowerCase();
      return matchesTag && (!q || haystack.includes(q));
    });
  }, [activeTag, query, posts]);

  return (
    <MarketingShell>
      <section className="mx-auto max-w-5xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">ContentNaija Playbook</span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">The Playbook</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">Real tactics, templates and practical AI marketing ideas for Nigerian small businesses — no fluff, no US-centric advice.</p>
        </div>

        <div className="mt-10 rounded-2xl border border-border bg-card/80 p-3 shadow-card backdrop-blur-sm sm:p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the playbook…" aria-label="Search blog posts" className="h-11 border-border bg-background pl-9" />
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {tags.map((tag) => (
              <button key={tag} type="button" onClick={() => setActiveTag(tag)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${activeTag === tag ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}>{tag}</button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">{filteredPosts.length} {filteredPosts.length === 1 ? "article" : "articles"}</p>
          {(query || activeTag !== "All") && <button type="button" onClick={() => { setQuery(""); setActiveTag("All"); }} className="text-xs font-semibold text-primary hover:underline">Clear filters</button>}
        </div>

        {filteredPosts.length ? (
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {filteredPosts.map((p, index) => (
              <Link key={p.id} to="/blog/$slug" params={{ slug: p.slug }} className={`group relative overflow-hidden rounded-2xl border border-border bg-card shadow-card transition hover:-translate-y-1 hover:border-primary/60 hover:shadow-elegant ${index === 0 && !query && activeTag === "All" ? "md:col-span-2" : ""}`}>
                {p.cover_url && <img src={p.cover_url} alt="" className="h-48 w-full object-cover transition duration-500 group-hover:scale-[1.02]" loading={index > 1 ? "lazy" : "eager"} />}
                <div className="relative p-6">
                  <div className="flex flex-wrap gap-1.5"><span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">{p.category}</span>{p.tags.slice(0, 3).map((t) => <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{t}</span>)}</div>
                  <h2 className="mt-3 text-xl font-bold leading-snug group-hover:text-primary sm:text-2xl">{p.title}</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground line-clamp-3">{p.description}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-3"><span className="flex items-center gap-1"><Calendar className="h-3 w-3" /> {new Date(p.published_at ?? p.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {p.read_min} min</span><span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {p.views_count}</span></div>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">Read article <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : <div className="mt-4 rounded-2xl border border-dashed border-border bg-card/70 px-6 py-14 text-center"><h2 className="text-lg font-semibold">No articles found</h2><p className="mt-2 text-sm text-muted-foreground">Try a different keyword or category.</p></div>}
      </section>
      <CtaStrip />
    </MarketingShell>
  );
}
