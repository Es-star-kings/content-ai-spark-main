create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),

  title text not null,
  slug text not null unique,
  excerpt text,
  content text not null default '',
  cover_image text,

  category text,
  tags text[] not null default '{}',

  author_id uuid references public.profiles(id) on delete set null,

  status text not null default 'draft'
    check (status in ('draft', 'published')),

  published_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists blog_posts_status_idx
  on public.blog_posts(status);

create index if not exists blog_posts_published_at_idx
  on public.blog_posts(published_at desc);

create index if not exists blog_posts_author_id_idx
  on public.blog_posts(author_id);

create or replace function public.update_blog_posts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists blog_posts_updated_at
on public.blog_posts;

create trigger blog_posts_updated_at
before update on public.blog_posts
for each row
execute function public.update_blog_posts_updated_at();

alter table public.blog_posts enable row level security;

drop policy if exists "Published blog posts are publicly readable"
on public.blog_posts;

create policy "Published blog posts are publicly readable"
on public.blog_posts
for select
using (
  status = 'published'
);

drop policy if exists "Admins can read all blog posts"
on public.blog_posts;

create policy "Admins can read all blog posts"
on public.blog_posts
for select
to authenticated
using (
  exists (
  select 1
  from public.user_roles
  where user_roles.user_id = auth.uid()
    and user_roles.role = 'admin'
)
);

drop policy if exists "Admins can insert blog posts"
on public.blog_posts;

create policy "Admins can insert blog posts"
on public.blog_posts
for insert
to authenticated
with check (
  exists (
  select 1
  from public.user_roles
  where user_roles.user_id = auth.uid()
    and user_roles.role = 'admin'
)
);

drop policy if exists "Admins can update blog posts"
on public.blog_posts;

create policy "Admins can update blog posts"
on public.blog_posts
for update
to authenticated
using (
  exists (
  select 1
  from public.user_roles
  where user_roles.user_id = auth.uid()
    and user_roles.role = 'admin'
)
)
with check (
  exists (
  select 1
  from public.user_roles
  where user_roles.user_id = auth.uid()
    and user_roles.role = 'admin'
)
);

drop policy if exists "Admins can delete blog posts"
on public.blog_posts;

create policy "Admins can delete blog posts"
on public.blog_posts
for delete
to authenticated
using (
  exists (
  select 1
  from public.user_roles
  where user_roles.user_id = auth.uid()
    and user_roles.role = 'admin'
)
);