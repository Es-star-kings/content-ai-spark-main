import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { templates, useCases } from "@/lib/content-data";

// Change this if you move to a custom domain.
const BASE_URL = "https://content-ai-spark-main.vercel.app";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Blog posts live in the database now, so list the published ones.
        let blogPaths: string[] = [];
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data } = await (supabaseAdmin as any)
            .from("blog_posts")
            .select("slug")
            .eq("status", "published");
          blogPaths = ((data ?? []) as Array<{ slug: string }>).map((r) => `/blog/${r.slug}`);
        } catch (err) {
          console.error("Sitemap: could not load blog posts", err);
        }

        const entries = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/pricing", changefreq: "monthly", priority: "0.9" },
          { path: "/templates", changefreq: "monthly", priority: "0.9" },
          { path: "/blog", changefreq: "weekly", priority: "0.8" },
          { path: "/about", changefreq: "yearly", priority: "0.5" },
          { path: "/contact", changefreq: "yearly", priority: "0.5" },
          ...blogPaths.map((path) => ({ path, changefreq: "monthly", priority: "0.7" })),
          ...templates.map((t) => ({ path: `/templates/${t.slug}`, changefreq: "monthly", priority: "0.8" })),
          ...useCases.map((u) => ({ path: `/for/${u.slug}`, changefreq: "monthly", priority: "0.7" })),
        ];
        const urls = entries
          .map(
            (e) =>
              `  <url>\n    <loc>${BASE_URL}${e.path}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
          )
          .join("\n");
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        return new Response(xml, {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
