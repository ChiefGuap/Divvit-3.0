-- Café cards show how many sleeves a café can still take. mp_cafes is readable column by column
-- (some columns are private), so a computed column on the row can't be selected through the API;
-- this returns the numbers for every café instead, and the app merges them in.
create or replace function public.mp_available_sleeves()
returns table (id uuid, available integer)
language sql stable security definer set search_path = '' as $$
  select c.id, public.available_sleeves(c)
    from public.mp_cafes c
   where c.sleeves_per_month > 0 and (c.verification_status = 'verified' or c.is_demo);
$$;
grant execute on function public.mp_available_sleeves() to anon, authenticated;
