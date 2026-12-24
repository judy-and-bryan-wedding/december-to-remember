-- Run once in Supabase SQL editor. Public photos are intentionally readable by anyone with the URL.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('wedding','wedding',true,350000,array['image/jpeg']);
create policy "Wedding gallery read" on storage.objects for select to anon,authenticated using (bucket_id='wedding');
create policy "Five fixed slots per account" on storage.objects for insert to authenticated with check (
 bucket_id='wedding' and name in (
   auth.uid()::text||'/1.jpg', auth.uid()::text||'/2.jpg', auth.uid()::text||'/3.jpg',
   auth.uid()::text||'/4.jpg', auth.uid()::text||'/5.jpg')
 and now() >= timestamptz '2026-12-27 16:00:00+08');
-- No update or delete policies for guests. Storage's unique object paths enforce five slots even with concurrent uploads.
