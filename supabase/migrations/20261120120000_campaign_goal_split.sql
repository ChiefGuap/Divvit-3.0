-- Campaigns ask two things now: the goal and how many sleeves in total (500–10,000).
-- The startup splits those sleeves across its cafés (each café at least 100, never more than it has
-- free). No branded drinks, and no dates from the startup: the Divvit team sets the start date when it
-- approves, and paying moves it to at least a week out so sleeves can be printed and shipped.

alter table public.mp_campaigns add column if not exists goal text
  check (goal is null or goal in ('awareness', 'engagement'));

-- What a café can still take: its monthly sleeves minus the sleeves in other open campaigns there.
-- Readable as a column of mp_cafes through the API (a computed field): select=...,available_sleeves
create or replace function public.available_sleeves(c public.mp_cafes)
returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, c.sleeves_per_month - coalesce((
    select sum(o.sleeves)::integer
      from public.mp_campaign_cafes o
      join public.mp_campaigns k on k.id = o.campaign_id
     where o.cafe_id = c.id
       and o.status in ('pending', 'accepted')
       and k.status in ('submitted', 'approved', 'paid', 'active')), 0));
$$;

-- One café's price for a number of sleeves: media (by market, traffic and demand) plus printing.
create or replace function public.mp_line_price(p_cafe public.mp_cafes, p_sleeves integer, p_open_offers integer)
returns table (price_cents integer, payout_cents integer)
language plpgsql stable set search_path = '' as $$
declare
  demand numeric := 1 + 0.04 * least(greatest(p_open_offers, 0), 4);
  media  numeric := p_sleeves * 15 * public.mp_market_factor(p_cafe.market_tier)
                      * public.mp_traffic_factor(p_cafe.weekly_cups) * demand;
begin
  price_cents  := round(media + p_sleeves * 6);
  payout_cents := round(media * 0.6);
  return next;
end;
$$;

-- Price for sleeves split across cafés. p_lines: [{"cafe_id": "...", "sleeves": 1500}, ...]
create or replace function public.mp_quote_split(p_lines jsonb)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r        record;
  c        public.mp_cafes;
  free     integer;
  opn      integer;
  pr       record;
  lines    jsonb := '[]'::jsonb;
  subtotal bigint := 0;
  n        integer := 0;
  total    integer := 0;
  rate     numeric;
  discount bigint;
  fee      bigint;
begin
  if jsonb_typeof(p_lines) is distinct from 'array' then raise exception 'pick at least one café'; end if;
  if jsonb_array_length(p_lines) > 250 then raise exception 'at most 250 cafés per campaign'; end if;

  for r in
    select (e ->> 'cafe_id')::uuid as id, max((e ->> 'sleeves')::integer) as sleeves
      from jsonb_array_elements(p_lines) e group by 1
  loop
    select * into c from public.mp_cafes x
     where x.id = r.id and x.sleeves_per_month > 0 and (x.verification_status = 'verified' or x.is_demo);
    if not found then continue; end if;
    free := public.available_sleeves(c);
    if coalesce(r.sleeves, 0) < 100 then raise exception '% needs at least 100 sleeves', c.name; end if;
    if r.sleeves > free then raise exception '% can only take % more sleeves right now', c.name, free; end if;
    select count(*) into opn from public.mp_campaign_cafes o where o.cafe_id = c.id and o.status in ('pending', 'accepted');
    select * into pr from public.mp_line_price(c, r.sleeves, opn);
    n := n + 1;
    total := total + r.sleeves;
    subtotal := subtotal + pr.price_cents;
    lines := lines || jsonb_build_object(
      'cafe_id', c.id, 'name', c.name, 'neighborhood', c.neighborhood, 'city', c.city,
      'sleeves', r.sleeves, 'branded_drink', false, 'price_cents', pr.price_cents, 'is_demo', c.is_demo);
  end loop;

  if n > 0 and (total < 500 or total > 10000) then raise exception 'a campaign is 500 to 10,000 sleeves'; end if;
  rate     := case when n >= 25 then 0.10 when n >= 10 then 0.05 else 0 end;
  discount := round(subtotal * rate);
  fee      := round((subtotal - discount) * 0.05);
  return jsonb_build_object(
    'lines', lines, 'cafe_count', n, 'sleeves', total, 'subtotal_cents', subtotal, 'discount_rate', rate,
    'discount_cents', discount, 'fee_cents', fee, 'total_cents', subtotal - discount + fee);
end;
$$;

create or replace function public.mp_submit_campaign_split(
  p_startup_id uuid, p_name text, p_goal text, p_lines jsonb,
  p_design jsonb, p_design_url text, p_locations jsonb, p_roi jsonb
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  cat   text;
  ok    jsonb;
  quote jsonb;
  n     integer;
  cid   uuid;
  r     record;
  c     public.mp_cafes;
  pr    record;
  opn   integer;
begin
  if uid is null then raise exception 'sign in to start a campaign' using errcode = '28000'; end if;
  select s.category into cat from public.mp_startups s where s.id = p_startup_id and s.owner_id = uid;
  if not found then raise exception 'that startup isn''t yours'; end if;
  if p_goal is null or p_goal not in ('awareness', 'engagement') then raise exception 'pick a goal for this campaign'; end if;

  -- only cafés that take this kind of brand (and never the startup owner's own café)
  select coalesce(jsonb_agg(jsonb_build_object('cafe_id', x.id, 'sleeves', w.sleeves)), '[]'::jsonb) into ok
    from (select (e ->> 'cafe_id')::uuid as id, max((e ->> 'sleeves')::integer) as sleeves
            from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) e group by 1) w
    join public.mp_cafes x on x.id = w.id
   where x.sleeves_per_month > 0
     and (x.verification_status = 'verified' or x.is_demo)
     and not (cat = any (x.blocked_categories))
     and (cardinality(x.accepted_categories) = 0 or cat = any (x.accepted_categories))
     and x.owner_id is distinct from uid;

  quote := public.mp_quote_split(ok);
  n := (quote ->> 'cafe_count')::integer;
  if n = 0 then raise exception 'none of those cafés can take this campaign — pick others'; end if;

  insert into public.mp_campaigns (
    startup_id, owner_id, name, goal, start_date, weeks, sleeves_per_cafe, branded_drink, design, design_url,
    locations, roi, subtotal_cents, discount_cents, fee_cents, total_cents)
  values (
    p_startup_id, uid, left(coalesce(nullif(trim(p_name), ''), 'Sleeve campaign'), 120), p_goal, null, 4,
    round((quote ->> 'sleeves')::numeric / n)::integer, false, coalesce(p_design, '{}'::jsonb), p_design_url,
    coalesce(p_locations, '[]'::jsonb), coalesce(p_roi, '{}'::jsonb),
    (quote ->> 'subtotal_cents')::integer, (quote ->> 'discount_cents')::integer,
    (quote ->> 'fee_cents')::integer, (quote ->> 'total_cents')::integer)
  returning id into cid;

  for r in select (e ->> 'cafe_id')::uuid as id, (e ->> 'sleeves')::integer as sleeves from jsonb_array_elements(quote -> 'lines') e loop
    select * into c from public.mp_cafes where id = r.id;
    select count(*) into opn from public.mp_campaign_cafes o
      where o.cafe_id = c.id and o.status in ('pending', 'accepted') and o.campaign_id <> cid;
    select * into pr from public.mp_line_price(c, r.sleeves, opn);
    insert into public.mp_campaign_cafes (campaign_id, cafe_id, sleeves, branded_drink, price_cents, payout_cents)
    values (cid, c.id, r.sleeves, false, pr.price_cents, pr.payout_cents);
  end loop;

  return cid;
end;
$$;

-- The team sets the start date when it approves (optional), paying moves it to at least a week out,
-- and the campaign lists and report carry the goal. These edit the current definitions in place.
do $$
declare
  d text;
  e text;
begin
  -- approve with an optional start date (new last parameter, so the old signature is dropped first)
  d := pg_get_functiondef('public.mp_admin_review_campaign(uuid, boolean, integer, text)'::regprocedure);
  e := replace(d, 'p_note text DEFAULT NULL::text)', 'p_note text DEFAULT NULL::text, p_start_date date DEFAULT NULL::date)');
  e := replace(e, '    amt := coalesce(p_final_cents, k.final_cents, k.total_cents);',
    E'    if p_start_date is not null and p_start_date < public.mp_campaign_today() then raise exception ''pick a start date from today on''; end if;\n    amt := coalesce(p_final_cents, k.final_cents, k.total_cents);');
  e := replace(e, 'set status = ''approved'', final_cents = amt,', 'set status = ''approved'', final_cents = amt, start_date = coalesce(p_start_date, start_date),');
  if e = d or position('p_start_date date' in e) = 0 or position('start_date = coalesce(p_start_date' in e) = 0 then
    raise exception 'mp_admin_review_campaign has changed; update this migration';
  end if;
  drop function public.mp_admin_review_campaign(uuid, boolean, integer, text);
  execute e;

  d := pg_get_functiondef('public.mp_mark_campaign_paid(text, uuid, text, text, integer)'::regprocedure);
  e := replace(d, 'set status = ''paid'', paid_at = now(), stripe_session_id = p_session, stripe_payment_intent = p_payment_intent',
    'set status = ''paid'', paid_at = now(), stripe_session_id = p_session, stripe_payment_intent = p_payment_intent,'
    || E'\n           start_date = greatest(coalesce(k.start_date, public.mp_campaign_today() + 7), public.mp_campaign_today() + 7)');
  if e = d then raise exception 'mp_mark_campaign_paid has changed; update this migration'; end if;
  execute e;

  d := pg_get_functiondef('public.mp_my_campaigns()'::regprocedure);
  e := replace(d, 'k.sleeves_per_cafe, k.branded_drink,', 'k.sleeves_per_cafe, k.branded_drink, k.goal,');
  if e = d then raise exception 'mp_my_campaigns has changed; update this migration'; end if;
  execute e;

  d := pg_get_functiondef('public.mp_admin_campaigns()'::regprocedure);
  e := replace(d, 'k.sleeves_per_cafe, k.branded_drink,', 'k.sleeves_per_cafe, k.branded_drink, k.goal,');
  if e = d then raise exception 'mp_admin_campaigns has changed; update this migration'; end if;
  execute e;

  d := pg_get_functiondef('public.mp_campaign_report(uuid)'::regprocedure);
  e := replace(d, '''branded_drink'', k.branded_drink,', '''branded_drink'', k.branded_drink, ''goal'', k.goal,');
  if e = d then raise exception 'mp_campaign_report has changed; update this migration'; end if;
  execute e;
end;
$$;

grant execute on function public.available_sleeves(public.mp_cafes) to anon, authenticated;
grant execute on function public.mp_quote_split(jsonb) to anon, authenticated;
grant execute on function public.mp_submit_campaign_split(uuid, text, text, jsonb, jsonb, text, jsonb, jsonb) to authenticated;
grant execute on function public.mp_admin_review_campaign(uuid, boolean, integer, text, date) to authenticated;
