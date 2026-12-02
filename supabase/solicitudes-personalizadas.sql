begin;

create table if not exists public.vandal_custom_requests (
  id uuid primary key,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references auth.users(id),
  phone text not null check (phone ~ '^[+]?[0-9]{8,15}$'),
  cut text not null check (cut in ('basica', 'oversize', 'boxy')),
  color text not null check (color in ('negro', 'blanco', 'gris')),
  size text not null check (char_length(btrim(size)) between 1 and 20),
  quantity integer not null check (quantity between 1 and 99),
  artwork jsonb not null check (jsonb_typeof(artwork) = 'object'),
  read_at timestamptz
);

alter table public.vandal_custom_requests enable row level security;
revoke all on public.vandal_custom_requests from anon, authenticated;
grant select, insert (id, phone, cut, color, size, quantity, artwork),
      update (read_at) on public.vandal_custom_requests to authenticated;

create index if not exists vandal_custom_requests_created_idx
  on public.vandal_custom_requests (created_at desc);
create index if not exists vandal_custom_requests_unread_idx
  on public.vandal_custom_requests (id) where read_at is null;

drop policy if exists vandal_requests_select on public.vandal_custom_requests;
create policy vandal_requests_select on public.vandal_custom_requests
  for select to authenticated using ((select public.vandal_is_admin()));

drop policy if exists vandal_requests_insert on public.vandal_custom_requests;
create policy vandal_requests_insert on public.vandal_custom_requests
  for insert to authenticated with check (
    (select public.vandal_is_admin()) and created_by = (select auth.uid())
  );

drop policy if exists vandal_requests_mark_read on public.vandal_custom_requests;
create policy vandal_requests_mark_read on public.vandal_custom_requests
  for update to authenticated
  using ((select public.vandal_is_admin()))
  with check ((select public.vandal_is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vandal-request-files', 'vandal-request-files', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists vandal_request_files_select on storage.objects;
create policy vandal_request_files_select on storage.objects
  for select to authenticated using (
    bucket_id = 'vandal-request-files' and (select public.vandal_is_admin())
  );

drop policy if exists vandal_request_files_insert on storage.objects;
create policy vandal_request_files_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'vandal-request-files' and (select public.vandal_is_admin())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 2
  );

drop policy if exists vandal_request_files_cleanup on storage.objects;
create policy vandal_request_files_cleanup on storage.objects
  for delete to authenticated using (
    bucket_id = 'vandal-request-files' and (select public.vandal_is_admin())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.vandal_custom_requests
      where id::text = (storage.foldername(name))[2] and created_by = (select auth.uid())
    )
  );

commit;
