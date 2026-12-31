// Cinema Space (Watch): types and the pure logic behind the library, the TMDB
// matching, "up next" and the recommendations. Nothing here touches the
// network; src/lib/tmdb.ts and src/stores/watch.ts do.

export type Kind = 'movie' | 'tv'
export type Verdict = 'love' | 'like' | 'no'
export type MatchState = 'pending' | 'matched' | 'review' | 'skipped'
export type Status = 'todo' | 'progress' | 'watched' | 'abandoned'

export interface WatchTitle {
  id: number
  legacyId: string | null
  tmdbId: number | null
  kind: Kind
  title: string
  // the title in its own language, kept only for a foreign-language title
  // whose original differs from the English one
  originalTitle: string | null
  year: number | null
  genre: string
  description: string
  rtCritics: number | null
  rtAudience: number | null
  scoresCheckedOn: string | null
  rtPath: string | null
  runtimeMin: number | null
  // released episodes per season; null marks an unknown count
  seasons: (number | null)[]
  posterPath: string | null
  tmdbRating: number | null
  matchState: MatchState
  watched: boolean
  // given up on: kept in the library, left out of Up next and the in-progress count
  abandoned: boolean
  verdict: Verdict | null
  removedAt: string | null
  createdAt: string
}

// Watched episodes of one title: "season:episode" → when it was ticked.
export type Seen = Record<string, string>

export const epKey = (season: number, episode: number) => `${season}:${episode}`

export const VERDICTS: { id: Verdict; label: string }[] = [
  { id: 'love', label: 'Loved it' },
  { id: 'like', label: 'Liked it' },
  { id: 'no', label: 'Not for us' },
]

export const KIND_LABEL: Record<Kind, string> = { movie: 'Film', tv: 'Series' }

// --- Progress ---------------------------------------------------------------

export interface Progress {
  status: Status
  done: number
  total: number
}

// A film is watched when its flag is set. A series is watched when the flag is
// set or every released episode is ticked; in progress when some are.
// Abandoned wins over in progress and not started, never over watched.
export function progressOf(t: Pick<WatchTitle, 'kind' | 'watched' | 'seasons'> & { abandoned?: boolean }, seen: Seen | undefined): Progress {
  if (t.kind === 'movie') return { status: t.watched ? 'watched' : t.abandoned ? 'abandoned' : 'todo', done: 0, total: 0 }
  let total = 0
  let done = 0
  t.seasons.forEach((n, i) => {
    if (!n) return
    total += n
    for (let e = 1; e <= n; e++) if (seen && seen[epKey(i + 1, e)]) done++
  })
  const all = total > 0 && done >= total && t.seasons.every((n) => !!n)
  const any = !!seen && Object.keys(seen).length > 0
  return { status: t.watched || all ? 'watched' : t.abandoned ? 'abandoned' : any ? 'progress' : 'todo', done, total }
}

// The first released episode that is not ticked, in airing order.
export function nextEpisode(seasons: (number | null)[], seen: Seen | undefined): { season: number; episode: number } | null {
  for (let i = 0; i < seasons.length; i++) {
    const n = seasons[i]
    if (!n) continue
    for (let e = 1; e <= n; e++) if (!seen || !seen[epKey(i + 1, e)]) return { season: i + 1, episode: e }
  }
  return null
}

export function fmtRuntime(min: number | null): string | null {
  if (!min) return null
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? `${h}h ${m}m` : `${m}m`
}

export function seasonsLabel(n: number): string {
  return n === 1 ? '1 season' : `${n} seasons`
}

export function fmtEpisode(season: number, episode: number): string {
  return `S${season} · E${episode}`
}

// --- Library filters and sorting --------------------------------------------

export type TypeFilter = 'all' | Kind
export type StatusFilter = 'all' | Status
export type VerdictFilter = 'all' | Verdict | 'none'
export type SortKey = 'az' | 'rt' | 'au' | 'year'

export interface LibraryFilters {
  q: string
  type: TypeFilter
  status: StatusFilter
  verdict: VerdictFilter
  sort: SortKey
}

export const DEFAULT_FILTERS: LibraryFilters = { q: '', type: 'all', status: 'all', verdict: 'all', sort: 'az' }

const sortName = (s: string) => s.replace(/^[^a-z0-9]+/i, '')

// On the critics sort TMDB's rating (out of 10) stands in for titles added
// after the Rotten Tomatoes snapshot.
const critics = (t: WatchTitle) => t.rtCritics ?? (t.tmdbRating != null ? Math.round(t.tmdbRating * 10) : -1)

export function compareTitles(a: WatchTitle, b: WatchTitle, sort: SortKey): number {
  const az = sortName(a.title).localeCompare(sortName(b.title), 'en', { numeric: true, sensitivity: 'base' })
  if (sort === 'rt') return critics(b) - critics(a) || az
  if (sort === 'au') return (b.rtAudience ?? -1) - (a.rtAudience ?? -1) || az
  if (sort === 'year') return (b.year ?? 0) - (a.year ?? 0) || az
  return az
}

export function matchesFilters(t: WatchTitle, p: Progress, f: LibraryFilters): boolean {
  if (f.type !== 'all' && t.kind !== f.type) return false
  if (f.status !== 'all' && p.status !== f.status) return false
  if (f.verdict !== 'all' && (f.verdict === 'none' ? t.verdict != null : t.verdict !== f.verdict)) return false
  const q = f.q.trim().toLowerCase()
  if (q && !`${t.title} ${t.description} ${t.genre}`.toLowerCase().includes(q)) return false
  return true
}

export function scoreGrade(v: number): 'good' | 'mid' | 'low' {
  return v >= 75 ? 'good' : v >= 60 ? 'mid' : 'low'
}

// --- Generated covers (the fallback when TMDB has no poster) ----------------

const PALETTE: [string, string][] = [
  ['#d7263d', '#fff4e6'], ['#0f7b6c', '#eafff8'], ['#2e294e', '#ffd166'], ['#f46036', '#1b1410'],
  ['#0b3954', '#cfe8f7'], ['#ffd23f', '#1d1a16'], ['#5a189a', '#ffe3fb'], ['#2d6a4f', '#f4f1bb'],
  ['#15161a', '#f2f2f2'], ['#e7e3da', '#1d1a16'], ['#ff5d8f', '#2b0f1a'], ['#1d4ed8', '#ffffff'],
]

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export interface CoverArt {
  bg: string
  fg: string
  pattern: number // 0..5
  top: boolean
  fontCqi: number // title size in container-query inline units
}

// A typographic colour-block cover derived from the title alone, so the same
// title always gets the same cover.
export function coverArt(seed: string, title: string): CoverArt {
  const h = hash(seed)
  const [bg, fg] = PALETTE[h % PALETTE.length]
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length), 1)
  const len = title.length
  const base = len <= 6 ? 40 : len <= 12 ? 31 : len <= 24 ? 23 : len <= 40 ? 17 : 13.5
  return { bg, fg, pattern: (h >>> 5) % 6, top: (h >>> 9) % 3 === 0, fontCqi: Math.max(7, Math.min(base, 80 / (0.66 * longest))) }
}

// --- TMDB shapes (the fields the app reads) ---------------------------------

export interface TmdbItem {
  id: number
  media_type?: string
  title?: string
  name?: string
  original_title?: string
  original_name?: string
  original_language?: string
  release_date?: string
  first_air_date?: string
  poster_path?: string | null
  overview?: string
  vote_average?: number
  vote_count?: number
  popularity?: number
}

export interface TmdbList {
  results?: TmdbItem[]
  total_pages?: number
}

export interface TmdbVideo {
  key: string
  site: string
  type: string
  official?: boolean
  name?: string
}

export interface TmdbProvider {
  provider_id: number
  provider_name: string
  logo_path?: string | null
  display_priority?: number
}

export interface TmdbRegionProviders {
  link?: string
  flatrate?: TmdbProvider[]
  free?: TmdbProvider[]
  ads?: TmdbProvider[]
  rent?: TmdbProvider[]
  buy?: TmdbProvider[]
}

export interface TmdbEpisodeRef {
  season_number: number
  episode_number: number
  air_date?: string | null
  name?: string
}

export interface TmdbDetails extends TmdbItem {
  genres?: { id: number; name: string }[]
  runtime?: number | null
  status?: string
  seasons?: { season_number: number; episode_count: number; name?: string; air_date?: string | null }[]
  last_episode_to_air?: TmdbEpisodeRef | null
  next_episode_to_air?: TmdbEpisodeRef | null
  videos?: { results?: TmdbVideo[] }
  'watch/providers'?: { results?: Record<string, TmdbRegionProviders> }
  external_ids?: { imdb_id?: string | null }
}

export interface TmdbSeason {
  season_number: number
  episodes?: { episode_number: number; name?: string; air_date?: string | null; runtime?: number | null }[]
}

export const REGION = 'ES'
export const LANGUAGE = 'en-US'

const IMAGE_BASE = 'https://image.tmdb.org/t/p/'

// Posters always load from TMDB's CDN; nothing is copied into the app.
export function posterUrl(path: string | null | undefined, size: 'w154' | 'w342' | 'w500' = 'w342'): string | null {
  return path && /^\/[\w.-]+$/.test(path) ? `${IMAGE_BASE}${size}${path}` : null
}

export function logoUrl(path: string | null | undefined): string | null {
  return path && /^\/[\w.-]+$/.test(path) ? `${IMAGE_BASE}w92${path}` : null
}

// JustWatch has no public per-title link, so a provider opens the title's
// search on JustWatch Spain, which lists every service with a direct link.
export function justWatchUrl(title: string): string {
  return `https://www.justwatch.com/es/buscar?q=${encodeURIComponent(title)}`
}

export function tmdbTitle(i: TmdbItem): string {
  return i.title ?? i.name ?? ''
}

// The original-language title of a foreign film or series, or null when the
// title is English-language or TMDB's English title is the original one.
export function foreignOriginal(i: TmdbItem): string | null {
  const original = (i.original_title ?? i.original_name ?? '').trim()
  if (!original || !i.original_language || i.original_language === 'en') return null
  return original.toLocaleLowerCase() === tmdbTitle(i).trim().toLocaleLowerCase() ? null : original
}

// "English title (Original title)" for foreign titles, the plain title otherwise.
export function withOriginal(title: string, original: string | null | undefined): string {
  return original ? `${title} (${original})` : title
}

export const displayTitle = (t: Pick<WatchTitle, 'title' | 'originalTitle'>) => withOriginal(t.title, t.originalTitle)
export const tmdbDisplayTitle = (i: TmdbItem) => withOriginal(tmdbTitle(i), foreignOriginal(i))

export function tmdbYear(i: TmdbItem): number | null {
  const d = i.release_date || i.first_air_date
  const y = d ? Number(d.slice(0, 4)) : NaN
  return Number.isFinite(y) && y > 1800 ? y : null
}

// The kind of a result from a mixed list; lists of one kind pass it in.
export function tmdbKind(i: TmdbItem, fallback?: Kind): Kind | null {
  if (i.media_type === 'movie' || i.media_type === 'tv') return i.media_type
  if (i.media_type) return null // people and the like
  return fallback ?? (i.title != null ? 'movie' : i.name != null ? 'tv' : null)
}

export const tmdbKey = (kind: Kind, id: number) => `${kind}:${id}`

// The trailer to play: a YouTube trailer, official first, then a teaser.
export function pickTrailer(videos: TmdbVideo[] | undefined): TmdbVideo | null {
  const yt = (videos ?? []).filter((v) => v.site === 'YouTube' && /^[\w-]{6,20}$/.test(v.key))
  const rank = (v: TmdbVideo) => (v.type === 'Trailer' ? 0 : v.type === 'Teaser' ? 2 : 9) + (v.official === false ? 1 : 0)
  const best = yt.filter((v) => rank(v) < 9).sort((a, b) => rank(a) - rank(b))[0]
  return best ?? null
}

export function youtubeEmbed(key: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(key)}?autoplay=1&rel=0`
}

export function youtubeSearch(title: string, year: number | null): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${year ?? ''} trailer`.replace(/\s+/g, ' ').trim())}`
}

// Released episodes per season, from a series' details: whole seasons before
// the one on air, and that season up to its latest aired episode. Specials
// (season 0) are left out.
export function releasedSeasons(d: TmdbDetails, today: string): (number | null)[] {
  const seasons = (d.seasons ?? []).filter((s) => s.season_number >= 1).sort((a, b) => a.season_number - b.season_number)
  const last = d.last_episode_to_air
  const out: (number | null)[] = []
  for (const s of seasons) {
    let n: number
    if (last) {
      if (s.season_number < last.season_number) n = s.episode_count
      else if (s.season_number === last.season_number) n = Math.min(s.episode_count || last.episode_number, last.episode_number)
      else continue
    } else {
      if (!s.air_date || s.air_date > today) continue
      n = s.episode_count
    }
    while (out.length < s.season_number - 1) out.push(null)
    out[s.season_number - 1] = n > 0 ? n : null
  }
  return out
}

// Whether an episode came out after the household last ticked one.
export function hasNewEpisodes(d: TmdbDetails, seen: Seen | undefined): boolean {
  const last = d.last_episode_to_air
  if (!last?.air_date || !seen) return false
  const stamps = Object.values(seen)
  if (!stamps.length || seen[epKey(last.season_number, last.episode_number)]) return false
  const latest = stamps.reduce((a, b) => (a > b ? a : b)).slice(0, 10)
  return last.air_date > latest
}

export interface WhereToWatch {
  link: string | null
  stream: TmdbProvider[]
  rent: TmdbProvider[]
  buy: TmdbProvider[]
}

export function whereToWatch(d: TmdbDetails, region = REGION): WhereToWatch | null {
  const r = d['watch/providers']?.results?.[region]
  if (!r) return null
  const uniq = (list: TmdbProvider[]) => {
    const seenIds = new Set<number>()
    return list.filter((p) => (seenIds.has(p.provider_id) ? false : (seenIds.add(p.provider_id), true)))
  }
  const w = {
    link: r.link ?? null,
    stream: uniq([...(r.flatrate ?? []), ...(r.free ?? []), ...(r.ads ?? [])]),
    rent: uniq(r.rent ?? []),
    buy: uniq(r.buy ?? []),
  }
  return w.stream.length || w.rent.length || w.buy.length ? w : null
}

// --- Matching the imported catalogue to TMDB --------------------------------

export function normalizeTitle(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '')
}

export interface MatchResult {
  match: TmdbItem | null
  candidates: TmdbItem[]
}

// INVARIANT [WATCH-02] — a title is matched automatically only on an exact
// title match (after normalising case, accents and punctuation) of the same
// kind whose year is the same or one either side, and only when exactly one
// result qualifies best. Everything else goes to a person on the review screen.
export function autoMatch(title: string, year: number | null, kind: Kind, results: TmdbItem[]): MatchResult {
  const sameKind = results.filter((r) => tmdbKind(r, kind) === kind)
  const candidates = sameKind.slice(0, 6)
  if (year == null) return { match: null, candidates }
  const want = normalizeTitle(title)
  const exact = sameKind.filter((r) => {
    const names = [r.title, r.name, r.original_title, r.original_name].filter((n): n is string => !!n)
    const y = tmdbYear(r)
    return y != null && Math.abs(y - year) <= 1 && names.some((n) => normalizeTitle(n) === want)
  })
  if (!exact.length) return { match: null, candidates }
  const sameYear = exact.filter((r) => tmdbYear(r) === year)
  const pool = sameYear.length ? sameYear : exact
  return { match: pool.length === 1 ? pool[0] : null, candidates }
}

// --- Recommendations --------------------------------------------------------

export interface Seed {
  title: string
  verdict: Verdict
  kind: Kind
  recs: TmdbItem[]
}

export interface Recommendation {
  item: TmdbItem
  kind: Kind
  seeds: string[]
  loved: number
  reason: string
}

export const MIN_SEEDS = 3

// INVARIANT [WATCH-03] — recommendations never include a title that is in the
// library, was dismissed, or is recommended by a title marked "Nem tetszett".
// Titles recommended by several seeds rank higher; ties break on TMDB rating.
export function rankRecommendations(seeds: Seed[], excluded: Set<string>): Recommendation[] {
  const blocked = new Set<string>()
  for (const s of seeds) if (s.verdict === 'no') for (const r of s.recs) blocked.add(tmdbKey(s.kind, r.id))

  const byKey = new Map<string, Recommendation>()
  const ordered = [...seeds.filter((s) => s.verdict === 'love'), ...seeds.filter((s) => s.verdict === 'like')]
  for (const s of ordered) {
    for (const item of s.recs) {
      const key = tmdbKey(s.kind, item.id)
      if (excluded.has(key) || blocked.has(key)) continue
      let rec = byKey.get(key)
      if (!rec) {
        rec = { item, kind: s.kind, seeds: [], loved: 0, reason: '' }
        byKey.set(key, rec)
      }
      if (rec.seeds.includes(s.title)) continue
      rec.seeds.push(s.title)
      if (s.verdict === 'love') rec.loved++
    }
  }
  const out = [...byKey.values()]
  for (const r of out) {
    const first = r.seeds[0]
    const more = r.seeds.length > 1 ? ` and ${r.seeds.length - 1} more` : ''
    r.reason = `${r.loved > 0 ? 'Because you loved' : 'Because you liked'}: ${first}${more}`
  }
  return out.sort(
    (a, b) => b.seeds.length - a.seeds.length || b.loved - a.loved || (b.item.vote_average ?? 0) - (a.item.vote_average ?? 0),
  )
}

export function isoToday(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function isoDaysFrom(days: number, d = new Date()): string {
  return isoToday(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days))
}

const DATE_FMT = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: 'numeric' })

export function fmtAirDate(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return DATE_FMT.format(new Date(y, m - 1, d))
}
