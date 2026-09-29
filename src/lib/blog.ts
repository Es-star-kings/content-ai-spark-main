import { supabase } from "@/integrations/supabase/client";

export type PublicBlogPost = {
  id: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  cover_url: string | null;
  author: string;
  category: string;
  tags: string[];
  status: "published";
  featured: boolean;
  read_min: number;
  published_at: string | null;
  views_count: number;
  created_at: string;
  updated_at: string;
};

export const BLOG_CATEGORIES = [
  "Nigerian Business",
  "Social Media Marketing",
  "AI & Marketing",
  "Small Business",
  "Growth Tips",
  "Content Creation",
  "WhatsApp Marketing",
];

export async function fetchPublishedBlogPosts() {
  const { data, error } = await (supabase as any)
    .from("blog_posts")
    .select("id, slug, title, description, content, cover_url, author, category, tags, status, featured, read_min, published_at, views_count, created_at, updated_at")
    .eq("status", "published")
    .order("featured", { ascending: false })
    .order("published_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as PublicBlogPost[];
}

export async function fetchPublishedBlogPost(slug: string) {
  const { data, error } = await (supabase as any)
    .from("blog_posts")
    .select("id, slug, title, description, content, cover_url, author, category, tags, status, featured, read_min, published_at, views_count, created_at, updated_at")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data ?? null) as PublicBlogPost | null;
}

export async function incrementBlogView(id: string) {
  await (supabase as any).rpc("increment_blog_view", { _post_id: id });
}

export function calculateReadTime(content: string) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, "").replace(/[\s-]+/g, "-").replace(/^-+|-+$/g, "");
}
