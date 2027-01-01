-- Gifts and clothes get their own budget lines instead of sharing 'other'
-- with everything uncategorised (language lessons, a phone, tobacco), so a
-- month's gift spend is read on its own.
-- INVARIANT [BUD-01]: budget_receipt_items stays the single home of the
-- item-to-line rule. Everything is carried over from 0019 unchanged (rates,
-- BUG-FX01; subscription match, BUG-S01); the only change is two branches
-- just before the 'other' fall-through.
-- The lines themselves ('gifts', 'clothes', with their amounts) are rows in
-- budget_lines, entered in the database and never committed (PRIV-01). A
-- month without those rows shows the spend under "Keret nélkül".

create or replace function public.budget_receipt_items(p_from date, p_to date)
returns table (receipt_id text, day date, merchant text, line text, eur numeric)
language sql stable security invoker set search_path = public
as $$
  with it as (
    select r.id, r.local_date as d, r.merchant_name as m, r.currency as cur,
           r.total_cents / 100.0 as tot,
           unnest(xpath('//item', r.raw_xml::xml)) as x
    from receipts r
    where r.local_date between p_from and p_to
  ), f as (
    select id, d, m, cur, tot,
      (xpath('/item/@category', x))[1]::text as cat,
      coalesce((xpath('/item/@sub', x))[1]::text, '') as sub,
      coalesce((xpath('/item/@line', x))[1]::text, '') as line_attr,
      ((xpath('/item/net/text()', x))[1]::text)::numeric as net
    from it
  ), rated as (
    select f.*,
      -- INVARIANT [BUG-FX01]: each currency converts at its own rate, never another currency's.
      -- Before: every non-EUR receipt used huf_eur_rate, so USD 19.09 counted as EUR 0.05.
      -- A currency with no rate gives a null rate: the receipt is reported as
      -- unconverted by budget_month() instead of being counted at a wrong rate.
      -- Each currency keeps the HUF rule from 0012: the latest budgeted month
      -- with that rate on or before the receipt, else the earliest later one.
      case cur
        when 'EUR' then 1
        when 'HUF' then coalesce(
          (select bm.huf_eur_rate from budget_months bm where bm.month <= f.d order by bm.month desc limit 1),
          (select bm.huf_eur_rate from budget_months bm where bm.month > f.d order by bm.month asc limit 1))
        when 'USD' then coalesce(
          (select bm.usd_eur_rate from budget_months bm where bm.month <= f.d and bm.usd_eur_rate is not null order by bm.month desc limit 1),
          (select bm.usd_eur_rate from budget_months bm where bm.month > f.d and bm.usd_eur_rate is not null order by bm.month asc limit 1))
      end as rate
    from f
  ), matched as (
    -- INVARIANT [BUG-S01]: a subscription receipt is counted on its auto line only, never also in Other.
    -- Before: auto lines used due_day only and the receipt also landed in Other (double count).
    -- Auto lines without a receipt must still fill on due_day: most subscriptions are never logged.
    -- Match order, among the auto lines of the receipt's own month (by local_date):
    -- the item's line="..." attribute, then the merchant name equal (ignoring
    -- case and outer spaces) to the line key, then to the line label. Exact
    -- equality on purpose: a substring match would send "Microsoft 365" or
    -- "Amazon Prime (Amazon.es)" to the wrong line. No match: sub_line is null
    -- and the item goes through the category rule as before.
    select rated.*,
      case when rated.sub = 'subscription' then (
        select bl.line from budget_lines bl
        where bl.month = date_trunc('month', rated.d)::date
          and bl.model = 'auto'
          and (bl.line = rated.line_attr
               or lower(bl.line) = lower(trim(rated.m))
               or lower(bl.label) = lower(trim(rated.m)))
        order by case
                   when bl.line = rated.line_attr then 0
                   when lower(bl.line) = lower(trim(rated.m)) then 1
                   else 2
                 end, bl.sort, bl.line
        limit 1
      ) end as sub_line
    from rated
  )
  select id, d, m,
    -- INVARIANT [BUG-S01]: a subscription receipt is counted on its auto line only, never also in Other.
    -- Before: auto lines used due_day only and the receipt also landed in Other (double count).
    -- Auto lines without a receipt must still fill on due_day: most subscriptions are never logged.
    -- A matched item takes its auto line here and never reaches the 'other'
    -- fall-through below.
    coalesce(sub_line, case
      when cat = 'housing' and sub = 'rent' then 'rent'
      when cat = 'housing' and sub in ('electricity', 'home-services') then 'electricity'
      when cat = 'housing' and (sub like 'water%' or sub in ('sewer-tax', 'waste-tax', 'vat') or m ilike 'Aig%es de Barcelona%') then 'water'
      when cat = 'housing' and sub = 'parking' then 'garage'
      when cat = 'housing' and sub in ('internet', 'mobile') then 'telecom'
      when cat = 'housing' then 'other'
      when sub in ('flights', 'membership') then 'travel'
      when cat = 'home-setup' then 'home-setup'
      when cat = 'admin' or sub in ('car-admin', 'car-repair', 'car-equipment') then 'admin'
      when cat = 'food' then 'groceries'
      when cat = 'alcohol' then 'drinks'
      when cat = 'household' then 'household'
      when cat = 'eating-out' then 'eating-out'
      when cat = 'kids' then 'kids'
      when cat = 'transport' then 'transport'
      when cat = 'leisure' then 'leisure'
      when cat = 'health' then 'health'
      -- INVARIANT [BUD-03]: gifts and clothes each have their own line and
      -- never share 'other' with anything else (language lessons, phone,
      -- tobacco stay there). Only items that would otherwise fall through to
      -- 'other' are split: a kids item keeps the kids line whatever its sub.
      when sub in ('gifts', 'gift') then 'gifts'
      when sub in ('clothing', 'clothes') then 'clothes'
      else 'other'
    end),
    net * (case when sum(net) over (partition by id) > 0 then tot / sum(net) over (partition by id) else 1 end) * rate
  from matched
$$;
