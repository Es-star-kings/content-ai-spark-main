-- ContentNaija AI Blog CMS
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  cover_url text,
  author text NOT NULL DEFAULT 'Team ContentNaija',
  category text NOT NULL DEFAULT 'Small Business',
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  featured boolean NOT NULL DEFAULT false,
  read_min integer NOT NULL DEFAULT 1 CHECK (read_min > 0),
  published_at timestamptz,
  views_count bigint NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS blog_posts_status_published_idx ON public.blog_posts(status, published_at DESC);
CREATE INDEX IF NOT EXISTS blog_posts_category_idx ON public.blog_posts(category);
CREATE INDEX IF NOT EXISTS blog_posts_featured_idx ON public.blog_posts(featured) WHERE featured = true;

CREATE TABLE IF NOT EXISTS public.blog_post_views (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS blog_post_views_post_id_idx ON public.blog_post_views(post_id);
CREATE INDEX IF NOT EXISTS blog_post_views_viewed_at_idx ON public.blog_post_views(viewed_at DESC);

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_post_views ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view published blog posts" ON public.blog_posts;
CREATE POLICY "Anyone can view published blog posts" ON public.blog_posts
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Admins manage blog posts" ON public.blog_posts;
CREATE POLICY "Admins manage blog posts" ON public.blog_posts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Anyone can record blog views" ON public.blog_post_views;
CREATE POLICY "Anyone can record blog views" ON public.blog_post_views
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.increment_blog_view(_post_id uuid)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE new_count bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.blog_posts WHERE id = _post_id AND status = 'published') THEN
    RETURN 0;
  END IF;
  INSERT INTO public.blog_post_views(post_id) VALUES (_post_id);
  UPDATE public.blog_posts SET views_count = views_count + 1, updated_at = now() WHERE id = _post_id;
  SELECT views_count INTO new_count FROM public.blog_posts WHERE id = _post_id;
  RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.increment_blog_view(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_blog_view(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_blog_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  IF NEW.status = 'published' AND NEW.published_at IS NULL THEN
    NEW.published_at = now();
  ELSIF NEW.status <> 'published' THEN
    NEW.published_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER blog_posts_updated_at
BEFORE INSERT OR UPDATE ON public.blog_posts
FOR EACH ROW EXECUTE FUNCTION public.set_blog_updated_at();

-- Seed the existing public articles so the upgrade does not leave the live blog empty.
INSERT INTO public.blog_posts (slug, title, description, content, author, category, tags, status, featured, read_min, published_at)
VALUES
('how-ai-captions-grow-nigerian-brands', 'How AI captions grow Nigerian small brands 3x faster', 'A practical playbook for Lagos SMEs: how AI-written captions in local voice outperform generic templates on Instagram and WhatsApp.', '# How AI captions grow Nigerian brands 3x faster\n\nMost caption tools sound like they were written for New York. Nigerian audiences respond to something specific — a rhythm, a warm hello, sometimes a small pidgin phrase where it fits.\n\n## Why voice matters\nWhen a caption sounds Nigerian, engagement climbs. It is why "Good morning oo, we open by 9" can feel more natural for a Lagos salon than "Open from 9 AM daily."\n\n## Three rules for AI-assisted captions\n1. **Feed the AI your brand context** — business, tone, target audience.\n2. **Ask for variations** — pick the one that sounds like you.\n3. **Always end with a call to action** — DM, WhatsApp, or a link.\n\n## What to measure\nTrack saves and DMs — not just likes. That is where conversion begins.\n', 'Team ContentNaija', 'AI & Marketing', ARRAY['Instagram','AI','Small Business'], 'published', true, 6, '2026-06-01T00:00:00Z'),
('whatsapp-broadcast-templates-that-convert', '5 WhatsApp broadcast templates that actually convert', 'Copy-and-paste WhatsApp broadcasts for restaurants, salons, fashion and services — written in a voice your customers already trust.', '# 5 WhatsApp broadcast templates that convert\n\nWhatsApp is where many Nigerian buying decisions happen. These templates work across industries — swap the specifics.\n\n## 1. Restock alert\n"Hi 👋 we just restocked your favourite [product]. Reply YES to reserve — first come first served."\n\n## 2. Flash discount\n"Weekend special: 15% off any [category] till Sunday 8pm. Reply CODE and we will send yours."\n\n## 3. Loyalty check-in\n"Long time! It has been a month since your last order — here is a small thank you: [offer]."\n\n## 4. Behind-the-scenes\n"Watch how we prep your [product] this morning 🎥 — quality that speaks for itself."\n\n## 5. Referral ask\n"Enjoyed us? Share our number with one friend and we will send you a small gift on your next visit."\n', 'Team ContentNaija', 'WhatsApp Marketing', ARRAY['WhatsApp','Templates'], 'published', false, 5, '2026-05-14T00:00:00Z'),
('instagram-content-ideas-lagos-smes', '30 Instagram content ideas for Lagos SMEs (never run out)', 'A month of Instagram post ideas built for Nigerian small businesses — with captions you can adapt in minutes.', '# 30 Instagram content ideas for Lagos SMEs\n\nStop staring at Canva. Use one idea per day for a full month.\n\n## Product week\n- Product close-up\n- Before/after using product\n- Customer holding product\n- "Which one would you choose?" carousel\n- Behind the scenes making it\n\n## Story week\n- Founder story\n- Team member spotlight\n- Where we started vs now\n- The moment we knew it was working\n- A lesson we learned this year\n\n## Community week\n- Customer testimonial screenshot\n- Repost a customer story\n- Answer a common DM publicly\n- Ask a poll question\n- Share a customer win\n\n## Value week\n- 3 tips your audience needs\n- A myth about your industry\n- Common mistake we fix\n- "Save this for later" educational post\n- Answer a frequently asked question\n\n## Promo week\n- Weekly special\n- New arrival drop\n- Countdown reminder\n- Bundle offer\n- Last day CTA\n\n## Fun week\n- Meme relevant to your industry\n- Lagos-life reference\n- Employee choice of the week\n- Behind-the-scenes blooper\n- "Vote your favourite" fun poll\n', 'Team ContentNaija', 'Content Creation', ARRAY['Instagram','Content Calendar'], 'published', false, 7, '2026-04-22T00:00:00Z')
ON CONFLICT (slug) DO NOTHING;
