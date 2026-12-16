-- Phase 8B: content-management foundation (see CMS-PLAN.md § 7).
--
-- Two layers keep drafts private:
--   * Working tables (projects, media, project_media, slots, slot_items, admins): admins only.
--     Visitors (the `anon` role) have no access at all, not even to read.
--   * `publications`: snapshots written by Publish. The only thing visitors can read.
-- So an edit to a live project stays invisible until it is published again.
--
-- "Admin" means: listed in public.admins AND logged in with two-step verification (aal2).
-- Run once in Supabase → SQL Editor, or with `supabase db push`.

-- ---------------------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------------------
create type public.content_status as enum ('draft', 'published', 'hidden');
create type public.media_kind as enum ('image', 'video');

-- ---------------------------------------------------------------------------------------
-- Admin accounts. Rows are added by the project owner in the SQL editor (see CMS-PLAN.md);
-- there is deliberately no way to add one from the website.
-- ---------------------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

-- Listed as an admin (any login strength). Used only to route the login screens.
create function public.is_admin_account()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

-- Listed AND finished two-step login in this session. Every write rule uses this.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin_account()
     and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

revoke all on function public.is_admin_account() from public, anon;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin_account() to authenticated;
grant execute on function public.is_admin() to authenticated;

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Media: one row per uploaded file.
--   storage_key  key in the PRIVATE R2 bucket (drafts/2026/12/<uuid>.webp). Unique, never reused.
--   public_url   set when first published (file copied to the public bucket).
--   variants     responsive sizes etc. filled by the dashboard in Phase 8C, e.g.
--                {"srcset":[{"key":"…","w":640}], "poster_id":"…", "preview_id":"…"}
-- ---------------------------------------------------------------------------------------
create table public.media (
  id uuid primary key default gen_random_uuid(),
  kind public.media_kind not null,
  -- Where the file lives. 'r2' for now; 'bunny' lets Bunny Stream video be added later (D3).
  storage text not null default 'r2' check (storage in ('r2', 'bunny')),
  storage_key text not null unique check (storage_key ~ '^drafts/[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.[a-z0-9]{2,5}$'),
  content_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  width integer check (width > 0),
  height integer check (height > 0),
  duration_s numeric(8, 2) check (duration_s >= 0),
  alt text not null default '' check (char_length(alt) <= 500),
  variants jsonb not null default '{}'::jsonb,
  poster_id uuid references public.media (id) on delete set null,
  preview_id uuid references public.media (id) on delete set null,
  public_url text,
  published_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------------------
-- Projects (working copy). Categories are the fixed list the design uses.
-- ---------------------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (
    category in ('Cinematic Reel', 'Destination Story', 'Hospitality', 'Photography', 'Experience')
  ),
  destination text check (char_length(destination) <= 120),
  year text check (year ~ '^[0-9]{4}$'),
  description text check (char_length(description) <= 600),
  status public.content_status not null default 'draft',
  on_home boolean not null default true,
  sort_order integer not null default 0,
  cover_media_id uuid references public.media (id) on delete set null,
  featured_video_id uuid references public.media (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  deleted_at timestamptz
);

create index projects_order_idx on public.projects (sort_order, created_at);

-- Gallery items of a project, in order.
create table public.project_media (
  project_id uuid not null references public.projects (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete restrict,
  role text not null check (role in ('photo', 'video')),
  sort_order integer not null default 0,
  primary key (project_id, media_id)
);

create index project_media_media_idx on public.project_media (media_id);

-- ---------------------------------------------------------------------------------------
-- Fixed single-image places on the site (profile photo, About backdrop, service backdrops,
-- social sharing image), plus ordered lists (About candid photos).
-- ---------------------------------------------------------------------------------------
create table public.slots (
  key text primary key check (
    key in ('profile_photo', 'about_backdrop', 'service_backdrop_1', 'service_backdrop_2',
            'service_backdrop_3', 'service_backdrop_4', 'share_image')
  ),
  media_id uuid references public.media (id) on delete set null,
  focus text check (focus ~ '^[0-9]{1,3}% [0-9]{1,3}%$'),
  updated_at timestamptz not null default now()
);

insert into public.slots (key) values
  ('profile_photo'), ('about_backdrop'), ('service_backdrop_1'), ('service_backdrop_2'),
  ('service_backdrop_3'), ('service_backdrop_4'), ('share_image');

create table public.slot_items (
  slot text not null check (slot in ('about_candid')),
  media_id uuid not null references public.media (id) on delete restrict,
  sort_order integer not null default 0,
  primary key (slot, media_id)
);

-- ---------------------------------------------------------------------------------------
-- Publications: what the public site reads. Written only by Publish (admins).
--   key 'project:<slug>'  payload = the Project object the site already uses
--   key 'slots'           payload = published slot images
-- ---------------------------------------------------------------------------------------
create table public.publications (
  key text primary key check (key ~ '^(project:[a-z0-9]+(-[a-z0-9]+)*|slots)$'),
  kind text not null check (kind in ('project', 'slots')),
  payload jsonb not null,
  sort_order integer not null default 0,
  published_at timestamptz not null default now(),
  published_by uuid default auth.uid() references auth.users (id) on delete set null
);

create trigger media_touch before update on public.media
  for each row execute function public.touch_updated_at();
create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();
create trigger slots_touch before update on public.slots
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.media enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.slots enable row level security;
alter table public.slot_items enable row level security;
alter table public.publications enable row level security;

-- Visitors get nothing from the working tables, even before row rules apply.
revoke all on public.admins, public.media, public.projects, public.project_media,
  public.slots, public.slot_items from anon;
revoke all on public.publications from anon;
grant select on public.publications to anon;

grant select on public.admins to authenticated;
revoke insert, update, delete on public.admins from authenticated;
grant select, insert, update, delete on public.media, public.projects, public.project_media,
  public.slots, public.slot_items, public.publications to authenticated;
revoke insert, delete on public.slots from authenticated;

-- admins: you can see only your own row; nobody can add, change or remove rows from the site.
create policy "admins: read own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Working tables: admins with two-step login only.
create policy "media: admin all" on public.media
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "projects: admin all" on public.projects
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "project_media: admin all" on public.project_media
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "slots: admin read/update" on public.slots
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "slot_items: admin all" on public.slot_items
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Publications: everyone may read; only admins may write.
create policy "publications: public read" on public.publications
  for select to anon, authenticated using (true);
create policy "publications: admin insert" on public.publications
  for insert to authenticated with check ((select public.is_admin()));
create policy "publications: admin update" on public.publications
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "publications: admin delete" on public.publications
  for delete to authenticated using ((select public.is_admin()));
