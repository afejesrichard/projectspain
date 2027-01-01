# Constraints

Rules that must survive any later rewrite. Each is marked in code with a
`// INVARIANT [..]` (or CONTRACT) comment at the site that enforces it.

## Expenses (Kiadások)

- **INVARIANT [EXP-01]** — the app never alters receipt content. Storage keeps
  the original `<receipt>` element text exactly as it appeared in the uploaded
  file; export re-emits it unchanged. If a parser cannot round-trip
  byte-for-byte, keep the raw substring from the uploaded file instead of
  re-serialising a DOM. Enforced in `src/lib/expenses.ts`
  (`extractReceiptRanges`, `buildExportXml`).

- **INVARIANT [EXP-02]** — the receipts list aggregates nothing. Its header
  shows the count of the visible set and no sum (the per-currency total was
  removed in January 2027: across currencies it read as nothing). Category,
  VAT, merchant and recurrence analysis of receipts is done by Claude on the
  exported file. The Budget module's month view is a separate feature with
  its own rules, BUD-01 and BUD-02. Enforced in `src/screens/Expenses.tsx`
  (the header).

- **INVARIANT [EXP-03]** — date range filtering uses `local_date`, derived from
  the receipt's own offset, never a UTC conversion. A receipt at `23:30+02:00`
  belongs to that calendar day. Enforced in `src/lib/expenses.ts`
  (`localDateOf`) and `src/screens/Expenses.tsx` (the range filter).

- **INVARIANT [EXP-04]** — money is never stored or compared as a float.
  Amounts live as integer cents (or the original decimal string inside the
  verbatim XML); every tolerance check compares integer cents. This binds the
  budget too: `budget_cents`, `net_pay_cents`, and every figure in
  `src/lib/budget.ts` is cents, with typed amounts parsed without float maths
  (`parseEurInput`). Enforced in `src/lib/expenses.ts` (`parseCents` and the
  arithmetic checks) and `src/lib/budget.ts`.

- **CONTRACT [EXP-05]** — duplicate detection is by receipt `@id`, and by
  merchant tax id (NIF) plus receipt number only when both exist. The `@id` is
  unique across the store: a second receipt with a stored `@id` never creates a
  second row and is never merged. It is skipped by default; the stored receipt
  is replaced only when the user chooses overwrite for that receipt on the
  import screen, and then the whole row (verbatim XML and every indexed
  column) is replaced in one update, so EXP-01 holds for the amended text. A
  duplicate `@id` inside one file is still rejected. A NIF and receipt-number
  match only warns, and is skipped by default. `reference/@type` is an open set: it is never validated, restricted
  or remapped, and a non-receipt-number reference (e.g. `nrc`) never feeds the
  NIF rule. Enforced by the `receipts` primary key
  (`supabase/migrations/0007_receipts.sql`), `src/data/repo.ts`
  (`insertReceipt`, 23505 → rejected; `replaceReceipt`, the only overwrite
  path), `src/lib/expenses.ts` and `src/screens/Expenses.tsx` (the overwrite
  choice and the NIF warning).

## Photos

- **INVARIANT [EGRESS-01]** — lists and grids never fetch the full-size
  `photos` column. They read the small `thumb`; full photos are fetched per row
  when a detail screen opens or a visitor taps a card. Enforced in
  `src/lib/thumb.ts`, `src/data/repo.ts` and `src/stores/moving.ts`.

## Loading

- **INVARIANT [LOAD-01]** — no module fetches data or opens a live channel
  before its route mounts. Module stores (`src/stores/moving.ts`,
  `src/stores/receipts.ts`, `src/stores/budget.ts`, `src/stores/watch.ts`) never load at import time;
  the route that needs one acquires its lifecycle on mount (a module's parent
  route, or a `Hold` around a group of routes) and releases it on unmount,
  which removes the channel. Home makes exactly one data call,
  `home_summary()`; its tiles paint first from the figures cached on the
  device and repaint when the summary lands. The service worker is registered
  only after sign-in, so the public catalogue never downloads the editor.
  Enforced in `src/lib/moduleLifecycle.ts`, `src/components/ModuleLayout.tsx`,
  `src/screens/Home.tsx`, `src/lib/homeSummary.ts` and `src/lib/pwa.ts`.

## Help

- **INVARIANT [HELP-01]** — no explanatory prose on a screen outside a help
  surface. A screen shows labels, numbers, state and controls. Any sentence
  that explains how to read something, or why, opens from a `<Help>` button
  beside its section title (at most one per section) or from the module's
  guide. Still allowed inline: a one-line empty state, an error or status
  line, a destructive-action confirmation, a chart legend. Help text lives in
  `src/help/<module>.ts`, keyed by id, and ships in that module's chunk.
  Enforced in `src/components/Help.tsx`.

## Budget

- **INVARIANT [BUD-01]** — the mapping from a receipt item to a budget line
  exists in one place, the `budget_receipt_items` database function, which
  also scales item nets to the printed total and converts each currency at
  its own rate (BUG-FX01). Nothing else classifies receipt items. Enforced in
  `supabase/migrations/0020_budget_gifts_clothes.sql` (the current
  definition).

- **INVARIANT [BUD-03]**: gifts and clothes each have their own line and
  never share `other` with anything else. An item that no earlier rule
  claims maps to `gifts` when its `@sub` is `gifts` (or `gift`), to `clothes`
  when it is `clothing` (or `clothes`), and only then to `other`, which keeps
  the rest (language lessons, electronics, tobacco). Earlier rules still win:
  a `kids` item stays on the kids line whatever its sub. The lines are rows
  in `budget_lines`; a month without them shows the spend under "Keret
  nélkül". Enforced in `supabase/migrations/0020_budget_gifts_clothes.sql`.

- **INVARIANT [BUG-S01]**: a subscription receipt is counted on its auto
  line only, never also in Other. A receipt item with `sub="subscription"`
  maps to the auto line of its month named by its `@line` attribute, else the
  one whose key or label equals the merchant name (case-insensitive, exact);
  with no match it stays in Other. An auto line with receipts shows their
  converted sum; one without still fills from `due_day`, because most
  subscriptions are never logged. The month total adds only that fallback on
  top of logged receipts. Enforced in
  `supabase/migrations/0018_budget_subscription_match.sql` and
  `src/lib/budget.ts` (`summarizeMonth`).

- **INVARIANT [BUG-FX01]**: each currency converts at its own rate, never
  another currency's. EUR is 1, HUF uses `huf_eur_rate`, USD uses
  `usd_eur_rate`, each from the latest budgeted month on or before the
  receipt that has it, else the earliest later one. A receipt in a currency
  with no rate is in no sum: `budget_month()` lists it under `unconverted`
  and the month view says so. Enforced in
  `supabase/migrations/0019_budget_currency_rates.sql` and
  `src/screens/budget/BudgetMonth.tsx` (`Unconverted`).

- **INVARIANT [BUD-02]** — the Budget module never writes to receipts. Its
  functions only read them, and its store writes only `budget_months` and
  `budget_lines`. Enforced in `supabase/migrations/0011_budget_functions.sql`
  and `src/stores/budget.ts`.

## Watch (Cinema Space)

- **INVARIANT [WATCH-01]** — the TMDB key exists only as the `TMDB_API_KEY`
  secret of the `tmdb` Edge Function. The browser calls that function, never
  TMDB's API, and the function serves signed-in callers only, on a fixed list
  of paths and parameters. Enforced in `supabase/functions/tmdb/index.ts` and
  `src/lib/tmdb.ts`.
- **INVARIANT [WATCH-02]** — a library title is linked to TMDB automatically
  only on an exact normalised title match with the year within one. Anything
  else waits on the review screen for a person. Enforced in `autoMatch`
  (`src/lib/watch.ts`) and its tests.
- **INVARIANT [WATCH-03]** — recommendations are seeded by loved titles, then
  liked ones; they never include a title that is in the library, dismissed,
  or similar to a disliked one, and each shows the titles it came from. With
  fewer than three seeds the screen shows trending instead. Enforced in
  `rankRecommendations` (`src/lib/watch.ts`) and its tests.
- **INVARIANT [WATCH-04]** — no control writes before the first confirmed
  read, and every write is optimistic with a revert and a visible message on
  failure. Enforced in `guard()` in `src/stores/watch.ts`.
- **INVARIANT [WATCH-05]** — nothing from YouTube loads until the trailer is
  tapped, the embed is the official privacy-enhanced player, and posters and
  logos are linked from TMDB, never copied. Enforced in
  `src/screens/watch/TitleDetail.tsx` and `src/lib/watch.ts`.

## Privacy

- **INVARIANT [PRIV-01]** — no personal data in the repository: the repo is
  public. Addresses, pay, budget amounts and their reasoning, and travel
  party details live in the database behind the login. Seeds that carry them
  are applied to the database directly and never committed; tests use
  synthetic figures. Enforced in `supabase/migrations/0010_budget.sql` (the
  note on seeding) and `src/help/help.test.ts` (help text carries no
  addresses or amounts).
