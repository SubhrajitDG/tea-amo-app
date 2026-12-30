-- Recipe photos: public-read bucket (dish photos), only admins can write. 700 KB cap, WebP/JPEG only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-photos', 'recipe-photos', true, 716800, array['image/webp','image/jpeg'])
on conflict (id) do nothing;

create policy "admin uploads recipe photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipe-photos' and public.is_admin());
create policy "admin updates recipe photos" on storage.objects for update to authenticated
  using (bucket_id = 'recipe-photos' and public.is_admin());
create policy "admin deletes recipe photos" on storage.objects for delete to authenticated
  using (bucket_id = 'recipe-photos' and public.is_admin());
