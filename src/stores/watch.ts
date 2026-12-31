import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { createModuleLifecycle, singleFlight } from '../lib/moduleLifecycle'
import { writeTile } from '../lib/tileCache'
import {
  epKey,
  isoToday,
  progressOf,
  releasedSeasons,
  tmdbKey,
  tmdbTitle,
  foreignOriginal,
  tmdbYear,
  type Kind,
  type MatchState,
  type Seen,
  type TmdbDetails,
  type TmdbItem,
  type Verdict,
  type WatchTitle,
} from '../lib/watch'
import { onSignOut, useSession } from './session'

// The Watch module: the library, the watched episodes and the dismissed list
// load when one of its routes mounts, and a live channel keeps two phones in
// step (INVARIANT [LOAD-01]).
//
// INVARIANT [WATCH-04] — nothing is written before the first confirmed read
// (`ready`), so a stale screen can never overwrite newer data. Every change
// shows at once, saves in the background, and on a failed save reverts and
// says so (`notice`).

interface TitleRow {
  id: number
  legacy_id: string | null
  tmdb_id: number | null
  kind: Kind
  title: string
  original_title: string | null
  year: number | null
  genre: string
  description: string
  rt_critics: number | null
  rt_audience: number | null
  scores_checked_on: string | null
  rt_path: string | null
  runtime_min: number | null
  seasons: unknown
  poster_path: string | null
  tmdb_rating: number | string | null
  match_state: MatchState
  watched: boolean
  abandoned: boolean | null
  verdict: Verdict | null
  removed_at: string | null
  created_at: string
}

interface EpisodeRow {
  title_id: number
  season: number
  episode: number
  watched_at: string
}

function rowToTitle(r: TitleRow): WatchTitle {
  const seasons = Array.isArray(r.seasons) ? r.seasons.map((n) => (typeof n === 'number' && n > 0 ? Math.round(n) : null)) : []
  return {
    id: r.id,
    legacyId: r.legacy_id,
    tmdbId: r.tmdb_id,
    kind: r.kind,
    title: r.title,
    originalTitle: r.original_title ?? null,
    year: r.year,
    genre: r.genre ?? '',
    description: r.description ?? '',
    rtCritics: r.rt_critics,
    rtAudience: r.rt_audience,
    scoresCheckedOn: r.scores_checked_on,
    rtPath: r.rt_path,
    runtimeMin: r.runtime_min,
    seasons,
    posterPath: r.poster_path,
    tmdbRating: r.tmdb_rating == null ? null : Number(r.tmdb_rating),
    matchState: r.match_state,
    watched: r.watched,
    abandoned: !!r.abandoned,
    verdict: r.verdict,
    removedAt: r.removed_at,
    createdAt: r.created_at,
  }
}

export interface TitleEdit {
  title?: string
  kind?: Kind
  year?: number | null
  genre?: string
  description?: string
  rtCritics?: number | null
  rtAudience?: number | null
}

interface WatchState {
  titles: WatchTitle[]
  seen: Record<number, Seen>
  dismissed: Record<string, true>
  loading: boolean
  error: boolean
  ready: boolean
  notice: string | null

  load: () => Promise<void>
  clearNotice: () => void
  setVerdict: (id: number, verdict: Verdict | null) => void
  setWatched: (id: number, watched: boolean) => void
  setAbandoned: (id: number, abandoned: boolean) => void
  setEpisodes: (id: number, pairs: [number, number][], watched: boolean) => void
  clearProgress: (id: number) => void
  editTitle: (id: number, edit: TitleEdit) => void
  removeTitle: (id: number) => void
  restoreTitle: (id: number) => void
  addFromTmdb: (kind: Kind, d: TmdbDetails) => Promise<number | null>
  syncFromTmdb: (id: number, d: TmdbDetails) => void
  setMatch: (id: number, kind: Kind, item: TmdbItem | null, state?: MatchState) => Promise<boolean>
  dismiss: (kind: Kind, tmdbId: number) => void
  undismiss: (kind: Kind, tmdbId: number) => void
}

const initial = () => ({
  titles: [] as WatchTitle[],
  seen: {} as Record<number, Seen>,
  dismissed: {} as Record<string, true>,
  loading: false,
  error: false,
  ready: false,
  notice: null as string | null,
})

const SAVE_FAILED = 'The change could not be saved. Check the connection and try again.'
const PAGE = 1000

async function fetchAll<T>(table: string, columns: string, order: string[]): Promise<T[] | null> {
  const out: T[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select(columns)
    for (const o of order) q = q.order(o)
    const { data, error } = await q.range(from, from + PAGE - 1)
    if (error || !data) return null
    out.push(...(data as unknown as T[]))
    if (data.length < PAGE) return out
  }
}

const loadOnce = singleFlight(async () => {
  const had = useWatch.getState().ready
  if (!had) useWatch.setState({ loading: true, error: false })
  const [titles, episodes, dismissed] = await Promise.all([
    fetchAll<TitleRow>('watch_titles', '*', ['id']),
    fetchAll<EpisodeRow>('watch_episodes', 'title_id, season, episode, watched_at', ['title_id', 'season', 'episode']),
    fetchAll<{ kind: Kind; tmdb_id: number }>('watch_dismissed', 'kind, tmdb_id', ['kind', 'tmdb_id']),
  ])
  if (!titles || !episodes || !dismissed) {
    useWatch.setState({ loading: false, error: !had })
    return
  }
  const seen: Record<number, Seen> = {}
  for (const e of episodes) (seen[e.title_id] ??= {})[epKey(e.season, e.episode)] = e.watched_at
  const gone: Record<string, true> = {}
  for (const d of dismissed) gone[tmdbKey(d.kind, d.tmdb_id)] = true
  useWatch.setState({ titles: titles.map(rowToTitle), seen, dismissed: gone, loading: false, error: false, ready: true })
})

const who = () => useSession.getState().actingAs

function guard(): boolean {
  const s = useWatch.getState()
  if (s.ready) return true
  useWatch.setState({ notice: 'Saved progress is still loading. Try again in a moment.' })
  return false
}

function patchTitle(id: number, patch: Partial<WatchTitle>) {
  useWatch.setState((s) => ({ titles: s.titles.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))
}

// Applies `patch` at once, writes `row`, and puts the old values back if the
// write fails.
function saveTitle(id: number, patch: Partial<WatchTitle>, row: Record<string, unknown>) {
  if (!guard()) return
  const before = useWatch.getState().titles.find((t) => t.id === id)
  if (!before) return
  const undo: Partial<WatchTitle> = {}
  for (const k of Object.keys(patch) as (keyof WatchTitle)[]) (undo as Record<string, unknown>)[k] = before[k]
  patchTitle(id, patch)
  void supabase
    .from('watch_titles')
    .update({ ...row, updated_by: who() })
    .eq('id', id)
    .then(({ error }) => {
      if (!error) return
      patchTitle(id, undo)
      useWatch.setState({ notice: SAVE_FAILED })
    })
}

export const useWatch = create<WatchState>((set, get) => ({
  ...initial(),
  load: loadOnce,
  clearNotice: () => set({ notice: null }),

  // Tapping the active verdict clears it; the screens pass null for that.
  setVerdict: (id, verdict) => saveTitle(id, { verdict }, { verdict }),
  setWatched: (id, watched) => saveTitle(id, { watched }, { watched }),
  setAbandoned: (id, abandoned) => saveTitle(id, { abandoned }, { abandoned }),

  setEpisodes: (id, pairs, watched) => {
    if (!guard() || !pairs.length) return
    const before = get().seen[id] ?? {}
    const next: Seen = { ...before }
    const now = new Date().toISOString()
    for (const [s, e] of pairs) {
      if (watched) next[epKey(s, e)] ??= now
      else delete next[epKey(s, e)]
    }
    set((st) => ({ seen: { ...st.seen, [id]: next } }))
    void supabase.rpc('watch_set_episodes', { p_title: id, p_episodes: pairs, p_watched: watched, p_by: who() }).then(({ error }) => {
      if (!error) return
      set((st) => ({ seen: { ...st.seen, [id]: before }, notice: SAVE_FAILED }))
    })
  },

  clearProgress: (id) => {
    if (!guard()) return
    const t = get().titles.find((x) => x.id === id)
    if (!t) return
    const before = get().seen[id] ?? {}
    const wasWatched = t.watched
    set((st) => ({ seen: { ...st.seen, [id]: {} } }))
    patchTitle(id, { watched: false })
    void Promise.all([
      supabase.from('watch_episodes').delete().eq('title_id', id),
      supabase.from('watch_titles').update({ watched: false, updated_by: who() }).eq('id', id),
    ]).then(([a, b]) => {
      if (!a.error && !b.error) return
      set((st) => ({ seen: { ...st.seen, [id]: before }, notice: SAVE_FAILED }))
      patchTitle(id, { watched: wasWatched })
      void get().load()
    })
  },

  editTitle: (id, e) => {
    const patch: Partial<WatchTitle> = {}
    const row: Record<string, unknown> = {}
    if (e.title !== undefined) (patch.title = e.title), (row.title = e.title)
    if (e.kind !== undefined) (patch.kind = e.kind), (row.kind = e.kind)
    if (e.year !== undefined) (patch.year = e.year), (row.year = e.year)
    if (e.genre !== undefined) (patch.genre = e.genre), (row.genre = e.genre)
    if (e.description !== undefined) (patch.description = e.description), (row.description = e.description)
    if (e.rtCritics !== undefined) (patch.rtCritics = e.rtCritics), (row.rt_critics = e.rtCritics)
    if (e.rtAudience !== undefined) (patch.rtAudience = e.rtAudience), (row.rt_audience = e.rtAudience)
    if (Object.keys(row).length) saveTitle(id, patch, row)
  },

  // Soft delete, so "restore" keeps working.
  removeTitle: (id) => {
    const at = new Date().toISOString()
    saveTitle(id, { removedAt: at }, { removed_at: at })
  },
  restoreTitle: (id) => saveTitle(id, { removedAt: null }, { removed_at: null }),

  // Adds a TMDB title with everything filled in: nothing is typed by hand. A
  // title that was removed earlier comes back instead of being duplicated.
  addFromTmdb: async (kind, d) => {
    if (!guard()) return null
    const existing = get().titles.find((t) => t.kind === kind && t.tmdbId === d.id)
    if (existing) {
      if (existing.removedAt) get().restoreTitle(existing.id)
      return existing.id
    }
    const { data, error } = await supabase
      .from('watch_titles')
      .insert({
        tmdb_id: d.id,
        kind,
        title: tmdbTitle(d) || 'Untitled',
        original_title: foreignOriginal(d),
        year: tmdbYear(d),
        genre: d.genres?.[0]?.name ?? '',
        description: d.overview ?? '',
        runtime_min: kind === 'movie' && d.runtime ? d.runtime : null,
        seasons: kind === 'tv' ? releasedSeasons(d, isoToday()) : [],
        poster_path: d.poster_path ?? null,
        tmdb_rating: d.vote_average ? Math.round(d.vote_average * 10) / 10 : null,
        match_state: 'matched',
        added_by: who(),
        updated_by: who(),
      })
      .select('*')
      .single()
    if (error || !data) {
      set({ notice: 'The title could not be added. Try again.' })
      return null
    }
    const title = rowToTitle(data as TitleRow)
    set((s) => ({ titles: s.titles.some((t) => t.id === title.id) ? s.titles : [...s.titles, title] }))
    return title.id
  },

  // Keeps the row's poster, rating and released episode counts current, so
  // the grid needs no TMDB call and new seasons appear without anyone editing
  // counts. Writes only when something changed.
  syncFromTmdb: (id, d) => {
    const t = get().titles.find((x) => x.id === id)
    if (!t || !get().ready) return
    const patch: Partial<WatchTitle> = {}
    const row: Record<string, unknown> = {}
    const original = foreignOriginal(d)
    if (d.original_language && original !== t.originalTitle) (patch.originalTitle = original), (row.original_title = original)
    const poster = d.poster_path ?? null
    if (poster && poster !== t.posterPath) (patch.posterPath = poster), (row.poster_path = poster)
    const rating = d.vote_average ? Math.round(d.vote_average * 10) / 10 : null
    if (rating != null && rating !== t.tmdbRating) (patch.tmdbRating = rating), (row.tmdb_rating = rating)
    if (t.kind === 'movie' && d.runtime && d.runtime !== t.runtimeMin) (patch.runtimeMin = d.runtime), (row.runtime_min = d.runtime)
    if (t.kind === 'tv') {
      const seasons = releasedSeasons(d, isoToday())
      if (seasons.length && JSON.stringify(seasons) !== JSON.stringify(t.seasons)) (patch.seasons = seasons), (row.seasons = seasons)
    }
    if (!Object.keys(row).length) return
    patchTitle(id, patch)
    // Housekeeping, not a person's edit: a failed write is simply retried the
    // next time the title is opened.
    void supabase.from('watch_titles').update(row).eq('id', id).then(() => {})
  },

  // Links a catalogue title to its TMDB entry (or records that it needs a
  // person, or was skipped). Returns false when the write was refused, e.g.
  // the TMDB title is already in the library under another entry.
  setMatch: async (id, kind, item, state) => {
    if (!guard()) return false
    const next: MatchState = state ?? (item ? 'matched' : 'skipped')
    const row: Record<string, unknown> = { match_state: next }
    const patch: Partial<WatchTitle> = { matchState: next }
    if (item && next === 'matched') {
      row.tmdb_id = item.id
      row.kind = kind
      row.poster_path = item.poster_path ?? null
      row.original_title = foreignOriginal(item)
      row.tmdb_rating = item.vote_average ? Math.round(item.vote_average * 10) / 10 : null
      patch.tmdbId = item.id
      patch.kind = kind
      patch.posterPath = item.poster_path ?? null
      patch.originalTitle = foreignOriginal(item)
      patch.tmdbRating = row.tmdb_rating as number | null
    }
    const { error } = await supabase.from('watch_titles').update(row).eq('id', id)
    if (error) return false
    patchTitle(id, patch)
    return true
  },

  dismiss: (kind, tmdbId) => {
    if (!guard()) return
    const key = tmdbKey(kind, tmdbId)
    set((s) => ({ dismissed: { ...s.dismissed, [key]: true } }))
    void supabase
      .from('watch_dismissed')
      .upsert({ kind, tmdb_id: tmdbId })
      .then(({ error }) => {
        if (!error) return
        set((s) => {
          const d = { ...s.dismissed }
          delete d[key]
          return { dismissed: d, notice: SAVE_FAILED }
        })
      })
  },

  undismiss: (kind, tmdbId) => {
    if (!guard()) return
    const key = tmdbKey(kind, tmdbId)
    set((s) => {
      const d = { ...s.dismissed }
      delete d[key]
      return { dismissed: d }
    })
    void supabase
      .from('watch_dismissed')
      .delete()
      .eq('kind', kind)
      .eq('tmdb_id', tmdbId)
      .then(({ error }) => {
        if (error) set((s) => ({ dismissed: { ...s.dismissed, [key]: true }, notice: SAVE_FAILED }))
      })
  },
}))

onSignOut(() => useWatch.setState(initial()))

// Home tile: the same three counts watch_summary() returns.
useWatch.subscribe((s, prev) => {
  if (!s.ready || (s.titles === prev.titles && s.seen === prev.seen)) return
  let titles = 0
  let watched = 0
  let inProgress = 0
  for (const t of s.titles) {
    if (t.removedAt) continue
    titles++
    const p = progressOf(t, s.seen[t.id]).status
    if (p === 'watched') watched++
    else if (p === 'progress') inProgress++
  }
  writeTile('watch', { titles, watched, inProgress })
})

// --- Live channel, open only while a Watch route is mounted -----------------
let channelSeq = 0

function subscribeWatch(): () => void {
  const set = useWatch.setState
  const channel = supabase
    .channel(`watch-live-${++channelSeq}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'watch_titles' }, (payload) => {
      set((s) => {
        if (payload.eventType === 'DELETE') {
          const oldId = (payload.old as { id?: number }).id
          return { titles: s.titles.filter((t) => t.id !== oldId) }
        }
        const title = rowToTitle(payload.new as unknown as TitleRow)
        const i = s.titles.findIndex((t) => t.id === title.id)
        if (i < 0) return { titles: [...s.titles, title] }
        const titles = s.titles.slice()
        titles[i] = title
        return { titles }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'watch_episodes' }, (payload) => {
      set((s) => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Partial<EpisodeRow>
        if (row.title_id == null || row.season == null || row.episode == null) return {}
        const cur = { ...(s.seen[row.title_id] ?? {}) }
        const key = epKey(row.season, row.episode)
        if (payload.eventType === 'DELETE') delete cur[key]
        else cur[key] = row.watched_at ?? new Date().toISOString()
        return { seen: { ...s.seen, [row.title_id]: cur } }
      })
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'watch_dismissed' }, (payload) => {
      set((s) => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as { kind?: Kind; tmdb_id?: number }
        if (!row.kind || row.tmdb_id == null) return {}
        const d = { ...s.dismissed }
        if (payload.eventType === 'DELETE') delete d[tmdbKey(row.kind, row.tmdb_id)]
        else d[tmdbKey(row.kind, row.tmdb_id)] = true
        return { dismissed: d }
      })
    })
    .subscribe((status) => {
      // Back after a dropped connection: reload, since changes made meanwhile
      // were not delivered.
      if (status === 'SUBSCRIBED' && useWatch.getState().ready) void useWatch.getState().load()
    })
  return () => {
    void supabase.removeChannel(channel)
  }
}

export const watchLifecycle = createModuleLifecycle({
  load: () => useWatch.getState().load(),
  subscribe: subscribeWatch,
})
