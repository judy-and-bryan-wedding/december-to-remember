-- Run in the wedding project's Supabase SQL editor to enable shared feedback.
begin;

create table if not exists public.story_photo_reactions (
  photo text not null check (photo ~ '^DSC[0-9]+[.]jpg$'),
  guest_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','love','care','laugh','wow','sad')),
  primary key (photo, guest_id)
);

create table if not exists public.story_photo_comments (
  id bigint generated always as identity primary key,
  photo text not null check (photo ~ '^DSC[0-9]+[.]jpg$'),
  guest_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists story_photo_comments_recent
  on public.story_photo_comments (photo, created_at desc);

alter table public.story_photo_reactions enable row level security;
alter table public.story_photo_comments enable row level security;
revoke all on public.story_photo_reactions, public.story_photo_comments from anon, authenticated;
grant select on public.story_photo_reactions to anon, authenticated;
grant select (photo, body, created_at) on public.story_photo_comments to anon, authenticated;
grant insert (photo, guest_id, body) on public.story_photo_comments to authenticated;
grant insert, update, delete on public.story_photo_reactions to authenticated;

drop policy if exists story_reactions_read on public.story_photo_reactions;
create policy story_reactions_read on public.story_photo_reactions for select to anon, authenticated using (true);
drop policy if exists story_reactions_own on public.story_photo_reactions;
create policy story_reactions_own on public.story_photo_reactions for all to authenticated
  using (guest_id = (select auth.uid())) with check (guest_id = (select auth.uid()));
drop policy if exists story_comments_read on public.story_photo_comments;
create policy story_comments_read on public.story_photo_comments for select to anon, authenticated using (true);
drop policy if exists story_comments_insert on public.story_photo_comments;
create policy story_comments_insert on public.story_photo_comments for insert to authenticated
  with check (guest_id = (select auth.uid()));

commit;
