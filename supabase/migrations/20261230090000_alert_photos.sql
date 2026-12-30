-- Report-a-problem photos: private bucket, tablet can only upload (no read/list), admins can read/delete.
alter table alerts add column photo_path text check (photo_path is null or length(photo_path) <= 100);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('alert-photos', 'alert-photos', false, 512000, array['image/webp','image/jpeg'])
on conflict (id) do nothing;

create policy "tablet uploads alert photos" on storage.objects for insert to anon
  with check (bucket_id = 'alert-photos');
create policy "admin reads alert photos" on storage.objects for select to authenticated
  using (bucket_id = 'alert-photos' and public.is_admin());
create policy "admin deletes alert photos" on storage.objects for delete to authenticated
  using (bucket_id = 'alert-photos' and public.is_admin());
