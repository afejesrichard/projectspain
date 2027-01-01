import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CinemaLockup } from './Brand'
import { color, font } from '../../theme'
import { useWatch } from '../../stores/watch'
import { runAutoMatch, useMatchRun } from '../../stores/watchMatch'
import { EmptyState, Skeleton } from '../../components/primitives'
import { helpFor } from '../../components/Help'
import { watchHelp } from '../../help/watch'
import { tmdb } from '../../lib/tmdb'
import {
  DEFAULT_FILTERS,
  compareTitles,
  displayTitle,
  fmtEpisode,
  hasNewEpisodes,
  matchesFilters,
  nextEpisode,
  progressOf,
  type LibraryFilters,
  type Progress,
  type SortKey,
  type StatusFilter,
  type TypeFilter,
  type VerdictFilter,
  type WatchTitle,
} from '../../lib/watch'
import { Cover, SectionTitle, Segmented, Tag, TitleCard, WatchNotice, btn, fieldStyle, useScrollMemory } from './shared'

const WatchHelp = helpFor(watchHelp)
const FILTER_KEY = 'ps-watch-filters'

function readFilters(): LibraryFilters {
  try {
    const raw = sessionStorage.getItem(FILTER_KEY)
    if (!raw) return DEFAULT_FILTERS
    const f = { ...DEFAULT_FILTERS, ...(JSON.parse(raw) as Partial<LibraryFilters>) }
    // a sort saved by an earlier version may no longer exist
    return ['az', 'tmdb', 'year'].includes(f.sort) ? f : { ...f, sort: DEFAULT_FILTERS.sort }
  } catch {
    return DEFAULT_FILTERS
  }
}

export function Library() {
  const titles = useWatch((s) => s.titles)
  const seen = useWatch((s) => s.seen)
  const ready = useWatch((s) => s.ready)
  const loading = useWatch((s) => s.loading)
  const error = useWatch((s) => s.error)
  const restoreTitle = useWatch((s) => s.restoreTitle)

  const [filters, setFilters] = useState<LibraryFilters>(readFilters)
  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters))
    } catch {
      /* kept for this visit only */
    }
  }, [filters])
  const set = <K extends keyof LibraryFilters>(k: K, v: LibraryFilters[K]) => setFilters((f) => ({ ...f, [k]: v }))

  const rows = useMemo(() => {
    const out: { t: WatchTitle; p: Progress }[] = []
    for (const t of titles) if (!t.removedAt) out.push({ t, p: progressOf(t, seen[t.id]) })
    return out
  }, [titles, seen])

  const shown = useMemo(
    () => rows.filter((r) => matchesFilters(r.t, r.p, filters)).sort((a, b) => compareTitles(a.t, b.t, filters.sort)),
    [rows, filters],
  )

  const tally = useMemo(() => {
    let watched = 0
    let progress = 0
    let loved = 0
    for (const r of rows) {
      if (r.p.status === 'watched') watched++
      else if (r.p.status === 'progress') progress++
      if (r.t.verdict === 'love') loved++
    }
    return { all: rows.length, watched, progress, loved }
  }, [rows])

  const removed = useMemo(() => titles.filter((t) => t.removedAt), [titles])
  // Titles that have never been looked up are matched in the background, so
  // posters arrive on their own; only the unsure ones need the review screen.
  const matchRun = useMatchRun((m) => m.run)
  useEffect(() => {
    if (ready) void runAutoMatch()
  }, [ready])

  const unmatched = useMemo(() => titles.filter((t) => !t.removedAt && (t.matchState === 'pending' || t.matchState === 'review')).length, [titles])

  useScrollMemory('library', ready)

  if (!ready) {
    if (error) return <EmptyState title="The library could not be loaded." hint="Check the connection and open it again." />
    return loading ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Skeleton w={220} h={30} />
        <Skeleton h={44} r={10} />
        <div style={gridStyle}>
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="mf-skeleton" style={{ aspectRatio: '2/3', borderRadius: 8 }} />
          ))}
        </div>
      </div>
    ) : null
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <CinemaLockup size={36} tagline />
      {matchRun && (
        <p role="status" style={{ margin: 0, fontFamily: font.mono, fontSize: 12, color: color.softInk }}>
          Fetching posters from TMDB: {matchRun.done} / {matchRun.total}
        </p>
      )}
      <ul aria-live="polite" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', margin: 0, padding: 0, listStyle: 'none' }}>
        <Tally n={tally.all} label="titles" />
        <Tally n={tally.watched} label="watched" />
        <Tally n={tally.progress} label="in progress" />
        <Tally n={tally.loved} label="loved" />
      </ul>

      <UpNext rows={rows} />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <input
          type="search"
          value={filters.q}
          onChange={(e) => set('q', e.target.value)}
          placeholder="Filter the library"
          aria-label="Filter the library by title and description"
          autoComplete="off"
          style={{ ...fieldStyle, flex: '1 1 200px' }}
        />
        <Segmented<TypeFilter>
          label="Type"
          value={filters.type}
          onChange={(v) => set('type', v)}
          options={[
            { id: 'all', label: 'All' },
            { id: 'movie', label: 'Films' },
            { id: 'tv', label: 'Series' },
          ]}
        />
        <select aria-label="Status" value={filters.status} onChange={(e) => set('status', e.target.value as StatusFilter)} style={selectStyle}>
          <option value="all">Any status</option>
          <option value="todo">Not started</option>
          <option value="progress">In progress</option>
          <option value="watched">Watched</option>
          <option value="abandoned">Abandoned</option>
        </select>
        <select aria-label="Verdict" value={filters.verdict} onChange={(e) => set('verdict', e.target.value as VerdictFilter)} style={selectStyle}>
          <option value="all">Any verdict</option>
          <option value="love">Loved it</option>
          <option value="like">Liked it</option>
          <option value="no">Not for us</option>
          <option value="none">No verdict yet</option>
        </select>
        <select aria-label="Sort" value={filters.sort} onChange={(e) => set('sort', e.target.value as SortKey)} style={selectStyle}>
          <option value="az">A to Z</option>
          <option value="tmdb">By TMDB rating</option>
          <option value="year">Newest first</option>
        </select>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <SectionTitle help={<WatchHelp id="watch.library" />}>
          {shown.length === rows.length ? `All ${rows.length} titles` : `${shown.length} of ${rows.length} titles`}
        </SectionTitle>
        {filters.q.trim().length >= 2 && (
          <Link to={`/cinema/search?q=${encodeURIComponent(filters.q.trim())}`} style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600 }}>
            Search TMDB too
          </Link>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="The library is empty." hint="Add anything from the Search tab." />
      ) : shown.length === 0 ? (
        <EmptyState title="Nothing matches these filters." />
      ) : (
        <div style={gridStyle}>
          {shown.map((r) => (
            <TitleCard key={r.t.id} title={r.t} progress={r.p} />
          ))}
        </div>
      )}

      <footer style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 18px', paddingTop: 6, fontSize: 13, color: color.softInk }}>
        {unmatched > 0 && <Link to="/cinema/matching">TMDB matching: {unmatched} waiting</Link>}
        {removed.length > 0 && (
          <span>
            {removed.length} removed ·{' '}
            <button type="button" onClick={() => removed.forEach((t) => restoreTitle(t.id))} style={btn.link}>
              Restore
            </button>
          </span>
        )}
        {unmatched === 0 && <Link to="/cinema/matching">TMDB matching</Link>}
        <Link to="/cinema/about">About and sources</Link>
      </footer>
      <WatchNotice />
    </div>
  )
}

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill,minmax(104px,1fr))',
  gap: '16px 12px',
}

const selectStyle: React.CSSProperties = { ...fieldStyle, flex: '1 1 130px', maxWidth: 220, paddingRight: 6 }

function Tally({ n, label }: { n: number; label: string }) {
  return (
    <li style={{ display: 'flex', alignItems: 'baseline', gap: 6, color: color.softInk, fontSize: 13.5 }}>
      <b style={{ fontFamily: font.display, fontWeight: 700, fontSize: 24, lineHeight: 1, color: color.ink, fontVariantNumeric: 'tabular-nums' }}>{n}</b>
      {label}
    </li>
  )
}

// Series in progress with their next unwatched episode. Each one's TMDB
// details are read once (cached a day on the server), which also keeps the
// row's released episode counts current.
const UP_NEXT_LIMIT = 12

function UpNext({ rows }: { rows: { t: WatchTitle; p: Progress }[] }) {
  const seen = useWatch((s) => s.seen)
  const [fresh, setFresh] = useState<Record<number, boolean>>({})

  const inProgress = useMemo(() => {
    const latest = (id: number) => Object.values(seen[id] ?? {}).reduce((a, b) => (a > b ? a : b), '')
    return rows
      .filter((r) => r.t.kind === 'tv' && r.p.status === 'progress')
      .sort((a, b) => latest(b.t.id).localeCompare(latest(a.t.id)))
      .slice(0, UP_NEXT_LIMIT)
  }, [rows, seen])

  const ids = inProgress.map((r) => `${r.t.id}:${r.t.tmdbId ?? ''}`).join(',')
  useEffect(() => {
    let alive = true
    for (const { t } of inProgress) {
      if (t.tmdbId == null) continue
      tmdb.details('tv', t.tmdbId).then(
        (d) => {
          if (!alive) return
          useWatch.getState().syncFromTmdb(t.id, d)
          setFresh((f) => ({ ...f, [t.id]: hasNewEpisodes(d, useWatch.getState().seen[t.id]) }))
        },
        () => {
          /* no TMDB right now: the stored counts still give the next episode */
        },
      )
    }
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])

  if (!inProgress.length) return null
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <SectionTitle help={<WatchHelp id="watch.upnext" />}>Up next</SectionTitle>
      <div className="mf-scroll-x" style={{ display: 'flex', gap: 10, margin: '0 -16px', padding: '0 16px 2px' }}>
        {inProgress.map(({ t, p }) => {
          const next = nextEpisode(t.seasons, seen[t.id])
          return (
            <Link
              key={t.id}
              to={`/cinema/title/${t.id}`}
              style={{
                flex: '0 0 auto',
                width: 232,
                display: 'grid',
                gridTemplateColumns: '54px minmax(0,1fr)',
                gap: 10,
                padding: 8,
                border: `1px solid ${color.line}`,
                borderRadius: 12,
                background: color.cardWhite,
                color: color.ink,
              }}
            >
              <Cover title={t.title} seed={t.legacyId ?? String(t.tmdbId ?? t.id)} kind="tv" year={null} posterPath={t.posterPath} size="w154" radius={5} />
              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'center' }}>
                <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayTitle(t)}</div>
                <div style={{ fontFamily: font.mono, fontSize: 11.5, color: color.mutedInk }}>{next ? fmtEpisode(next.season, next.episode) : 'All caught up'}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: font.mono, fontSize: 11, color: color.softInk }}>
                  {p.total > 0 && <span>{p.done}/{p.total}</span>}
                  {fresh[t.id] && <Tag tone={color.sell}>New episode</Tag>}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
