-- Requiere las migraciones de solicitudes personalizadas y borrado ya aplicadas.
begin;

create or replace function public.vandal_guest_request_saved()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'is_anonymous') = 'true', false)
    and exists (
      select 1 from public.vandal_custom_requests
      where id = (select auth.uid()) and created_by = (select auth.uid())
    );
$$;
revoke all on function public.vandal_guest_request_saved() from public, anon;
grant execute on function public.vandal_guest_request_saved() to authenticated;

create or replace function public.vandal_guest_request_files_ready(front_file text, back_file text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  with folder as (
    select concat(auth.uid(), '/', auth.uid(), '/') as prefix
  )
  select coalesce((select auth.jwt() ->> 'is_anonymous') = 'true', false)
    and (front_file is not null or back_file is not null)
    and (front_file is null or front_file ~ '^estampa-frente\.(png|jpg|webp)$')
    and (back_file is null or back_file ~ '^estampa-espalda\.(png|jpg|webp)$')
    and not exists (
      select 1 from unnest(array['vista-frente.png', 'vista-espalda.png', front_file, back_file]) as files(filename)
      cross join folder
      where filename is not null and not exists (
        select 1 from storage.objects
        where bucket_id = 'vandal-request-files' and name = folder.prefix || filename
      )
    );
$$;
revoke all on function public.vandal_guest_request_files_ready(text, text) from public, anon;
grant execute on function public.vandal_guest_request_files_ready(text, text) to authenticated;

drop policy if exists vandal_guest_requests_insert on public.vandal_custom_requests;
create policy vandal_guest_requests_insert on public.vandal_custom_requests
  for insert to authenticated with check (
    (select auth.jwt() ->> 'is_anonymous') = 'true'
    and id = (select auth.uid()) and created_by = (select auth.uid())
    and coalesce(char_length(btrim(artwork ->> 'nombre')), 0) between 1 and 80
    and octet_length(artwork::text) <= 4096
    and public.vandal_guest_request_files_ready(
      artwork #>> '{frente,archivo}', artwork #>> '{espalda,archivo}'
    )
  );

drop policy if exists vandal_guest_files_insert on storage.objects;
create policy vandal_guest_files_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'vandal-request-files'
    and (select auth.jwt() ->> 'is_anonymous') = 'true'
    and name ~ concat('^', (select auth.uid()), '/', (select auth.uid()),
                       '/(vista-(frente|espalda)\.png|estampa-(frente|espalda)\.(png|jpg|webp))$')
    and not (select public.vandal_guest_request_saved())
  );

drop policy if exists vandal_guest_draft_read on storage.objects;
create policy vandal_guest_draft_read on storage.objects
  for select to authenticated using (
    bucket_id = 'vandal-request-files'
    and (select auth.jwt() ->> 'is_anonymous') = 'true'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and not (select public.vandal_guest_request_saved())
  );

drop policy if exists vandal_guest_draft_delete on storage.objects;
create policy vandal_guest_draft_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'vandal-request-files'
    and (select auth.jwt() ->> 'is_anonymous') = 'true'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and not (select public.vandal_guest_request_saved())
  );

commit;
