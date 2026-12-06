begin;

alter table public.vandal_products
  add column if not exists size_prices jsonb not null default '{}'::jsonb;

create or replace function public.vandal_valid_size_prices(prices jsonb, allowed_sizes text[])
returns boolean
language plpgsql immutable set search_path = ''
as $$
declare entry record;
begin
  if prices is null or jsonb_typeof(prices) <> 'object' then return false; end if;
  if (select count(*) from jsonb_each(prices)) > 20 then return false; end if;
  for entry in select * from jsonb_each(prices) loop
    if not coalesce(entry.key = any(allowed_sizes), false) then return false; end if;
    if entry.value <> 'null'::jsonb then
      if jsonb_typeof(entry.value) <> 'number' then return false; end if;
      if (entry.value::text)::numeric < 0
         or (entry.value::text)::numeric > 9007199254740991
         or trunc((entry.value::text)::numeric) <> (entry.value::text)::numeric
      then return false; end if;
    end if;
  end loop;
  return true;
end;
$$;

alter table public.vandal_products
  drop constraint if exists vandal_products_size_prices_check;
alter table public.vandal_products
  add constraint vandal_products_size_prices_check
  check (public.vandal_valid_size_prices(size_prices, sizes));

notify pgrst, 'reload schema';
commit;
