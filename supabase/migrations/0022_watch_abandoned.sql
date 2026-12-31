-- A title the household gave up on. It stays in the library but leaves Up
-- next and the in-progress count.
alter table public.watch_titles add column if not exists abandoned boolean not null default false;

create or replace function public.watch_summary()
returns jsonb
language sql stable security invoker set search_path = public
as $$
  with t as (
    select w.id, w.kind, w.watched, w.abandoned,
      (select count(*) from watch_episodes e where e.title_id = w.id) as seen,
      (select coalesce(sum((s.value)::int), 0) from jsonb_array_elements_text(w.seasons) s where s.value ~ '^\d+$') as total,
      (select bool_and(coalesce(s.value ~ '^\d+$', false)) from jsonb_array_elements_text(w.seasons) s) as known
    from watch_titles w
    where w.removed_at is null
  )
  select jsonb_build_object(
    'titles', count(*),
    'watched', count(*) filter (where watched or (kind = 'tv' and total > 0 and coalesce(known, false) and seen >= total)),
    'in_progress', count(*) filter (where kind = 'tv' and not watched and not abandoned and seen > 0 and not (total > 0 and coalesce(known, false) and seen >= total))
  ) from t
$$;
