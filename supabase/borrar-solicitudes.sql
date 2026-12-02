begin;

grant delete on public.vandal_custom_requests to authenticated;

drop policy if exists vandal_requests_delete on public.vandal_custom_requests;
create policy vandal_requests_delete on public.vandal_custom_requests
  for delete to authenticated using ((select public.vandal_is_admin()));

drop policy if exists vandal_request_files_cleanup on storage.objects;
create policy vandal_request_files_cleanup on storage.objects
  for delete to authenticated using (
    bucket_id = 'vandal-request-files'
    and (select public.vandal_is_admin())
    and array_length(storage.foldername(name), 1) = 2
    and not exists (
      select 1 from public.vandal_custom_requests
      where id::text = (storage.foldername(name))[2]
    )
  );

commit;
