-- Contact inbox for public website messages.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  status text not null default 'unread',
  created_at timestamptz not null default now(),
  read_at timestamptz null,
  constraint contact_messages_status_check
    check (status in ('unread', 'read', 'replied', 'archived'))
);

create index if not exists contact_messages_created_at_idx
  on public.contact_messages (created_at desc);

create index if not exists contact_messages_status_idx
  on public.contact_messages (status);

alter table public.contact_messages enable row level security;

-- No direct browser access. Public submissions and admin reads/updates go through
-- trusted TanStack Start server functions, where input and admin access are checked.
