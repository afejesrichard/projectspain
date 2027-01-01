-- Cinema Space shows a foreign title as "English title (Original title)".
-- The original is kept only when the title is not English-language and its
-- original differs from the English one; it is filled from TMDB when a title
-- is added, matched or opened.
alter table public.watch_titles add column if not exists original_title text;
