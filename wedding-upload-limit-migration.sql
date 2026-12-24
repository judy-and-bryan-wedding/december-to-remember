-- Run in the existing wedding project's Supabase SQL Editor.
begin;
drop policy if exists "Three fixed slots per account" on storage.objects;
drop policy if exists "Five fixed slots per account" on storage.objects;
create policy "Five fixed slots per account" on storage.objects for insert to authenticated with check (
  bucket_id='wedding' and name in (
    auth.uid()::text||'/1.jpg', auth.uid()::text||'/2.jpg', auth.uid()::text||'/3.jpg',
    auth.uid()::text||'/4.jpg', auth.uid()::text||'/5.jpg')
  and now() >= timestamptz '2026-12-27 16:00:00+08');
commit;
