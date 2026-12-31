import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { color, font } from '../../theme'
import { useWatch } from '../../stores/watch'
import { EmptyState, Skeleton } from '../../components/primitives'
import { helpFor } from '../../components/Help'
import { watchHelp } from '../../help/watch'
import { tmdb, tmdbErrorText } from '../../lib/tmdb'
import { KIND_LABEL, autoMatch, tmdbTitle, tmdbYear, type Kind, type TmdbItem, type WatchTitle } from '../../lib/watch'
import { Cover, SectionTitle, TmdbProblem, WatchNotice, btn, disabledStyle } from './shared'

const WatchHelp = helpFor(watchHelp)

// Links the imported catalogue to TMDB. The automatic pass accepts only exact
// matches (INVARIANT [WATCH-02]); everything else waits here for a person to
// pick the right entry or skip it. Safe to run again: matched titles are left
// alone.

const PAGE = 8

export function Review() {
  const titles = useWatch((s) => s.titles)
  const ready = useWatch((s) => s.ready)
  const setMatch = useWatch((s) => s.setMatch)

  const live = useMemo(() => titles.filter((t) => !t.removedAt), [titles])
  const pending = live.filter((t) => t.matchState === 'pending')
  const review = live.filter((t) => t.matchState === 'review')
  const skipped = live.filter((t) => t.matchState === 'skipped')
  const matched = live.length - pending.length - review.length - skipped.length

  const [run, setRun] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const stop = useRef(false)
  useEffect(
    () => () => {
      stop.current = true
    },
    [],
  )

  const start = async () => {
    const queue = pending.slice()
    stop.current = false
    setError(null)
    setRun({ done: 0, total: queue.length })
    let done = 0
    const worker = async () => {
      for (;;) {
        const t = queue.shift()
        if (!t || stop.current) return
        try {
          const r = await tmdb.searchKind(t.kind, t.title)
          const { match } = autoMatch(t.title, t.year, t.kind, r.results ?? [])
          // A refused write means that TMDB entry is already in the library
          // under another title: a person has to look at it.
          const ok = match ? await setMatch(t.id, t.kind, match) : false
          if (!ok) await setMatch(t.id, t.kind, null, 'review')
        } catch (e) {
          stop.current = true
          setError(tmdbErrorText(e))
          return
        }
        done++
        setRun({ done, total: done + queue.length })
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setRun(null)
  }

  const [shown, setShown] = useState(PAGE)

  if (!ready) return <Skeleton h={120} r={12} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 760 }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h1 style={{ margin: 0, fontFamily: font.display, fontWeight: 700, fontSize: 24 }}>TMDB-párosítás</h1>
          <WatchHelp id="watch.review" />
        </div>
        <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', margin: 0, padding: 0, listStyle: 'none', fontFamily: font.mono, fontSize: 12.5, color: color.softInk }}>
          <li>{matched} párosítva</li>
          <li>{pending.length} vár</li>
          <li>{review.length} ellenőrizendő</li>
          <li>{skipped.length} kihagyva</li>
        </ul>
        {(pending.length > 0 || run) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            {run ? (
              <>
                <button type="button" onClick={() => (stop.current = true)} style={btn.quiet}>
                  Leállítás
                </button>
                <span role="status" style={{ fontFamily: font.mono, fontSize: 12.5, color: color.mutedInk }}>
                  {run.done} / {run.total}
                </span>
              </>
            ) : (
              <button type="button" onClick={start} style={btn.primary}>
                Automatikus párosítás ({pending.length})
              </button>
            )}
          </div>
        )}
        {error && <TmdbProblem error={error} />}
      </header>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle count={review.length}>Ellenőrizendő</SectionTitle>
        {review.length === 0 ? (
          <EmptyState title={pending.length ? 'Előbb futtasd az automatikus párosítást.' : 'Nincs ellenőrizendő cím.'} />
        ) : (
          <>
            {review.slice(0, shown).map((t) => (
              <ReviewRow key={t.id} title={t} />
            ))}
            {review.length > shown && (
              <button type="button" onClick={() => setShown((n) => n + PAGE)} style={{ ...btn.quiet, alignSelf: 'flex-start' }}>
                Továbbiak ({review.length - shown})
              </button>
            )}
          </>
        )}
      </section>

      {skipped.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <SectionTitle count={skipped.length}>Kihagyva</SectionTitle>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {skipped.map((t) => (
              <li key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
                <Link to={`/neznivalo/cim/${t.id}`} style={{ color: color.ink, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {t.title}
                </Link>
                <button type="button" onClick={() => void setMatch(t.id, t.kind, null, 'review')} style={{ ...btn.link, marginLeft: 'auto', flex: '0 0 auto' }}>
                  Mégis párosítom
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <WatchNotice />
    </div>
  )
}

function ReviewRow({ title: t }: { title: WatchTitle }) {
  const setMatch = useWatch((s) => s.setMatch)
  const [kind, setKind] = useState<Kind>(t.kind)
  const [candidates, setCandidates] = useState<TmdbItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    setCandidates(null)
    setError(null)
    tmdb.searchKind(kind, t.title).then(
      (r) => alive && setCandidates(autoMatch(t.title, t.year, kind, r.results ?? []).candidates),
      (e) => alive && setError(tmdbErrorText(e)),
    )
    return () => {
      alive = false
    }
  }, [kind, t.title, t.year])

  const pick = async (item: TmdbItem | null) => {
    setBusy(true)
    const ok = await setMatch(t.id, kind, item)
    setBusy(false)
    if (!ok) useWatch.setState({ notice: item ? 'Ez a TMDB-cím már szerepel a könyvtárban egy másik bejegyzésnél.' : 'A változást nem sikerült menteni.' })
  }
  const other: Kind = kind === 'movie' ? 'tv' : 'movie'

  return (
    <div style={{ border: `1px solid ${color.line}`, borderRadius: 12, background: color.cardWhite, padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '2px 10px' }}>
        <Link to={`/neznivalo/cim/${t.id}`} style={{ color: color.ink, fontFamily: font.display, fontWeight: 700, fontSize: 16 }}>
          {t.title}
        </Link>
        <span style={{ fontFamily: font.mono, fontSize: 11.5, color: color.softInk }}>
          {KIND_LABEL[t.kind]}
          {t.year ? ` · ${t.year}` : ''}
        </span>
      </div>
      {error ? (
        <span style={{ fontSize: 13, color: color.softInk }}>{error}</span>
      ) : !candidates ? (
        <Skeleton h={96} r={8} />
      ) : candidates.length === 0 ? (
        <span style={{ fontSize: 13, color: color.softInk }}>Nincs jelölt ebben a kategóriában.</span>
      ) : (
        <div className="mf-scroll-x" style={{ display: 'flex', gap: 10 }}>
          {candidates.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() => void pick(c)}
              aria-label={`${tmdbTitle(c)} (${tmdbYear(c) ?? '?'}) kiválasztása`}
              style={{ flex: '0 0 92px', width: 92, padding: 0, border: 'none', background: 'none', color: color.ink, cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 5, ...disabledStyle(busy) }}
            >
              <Cover title={tmdbTitle(c)} seed={`${kind}-${c.id}`} kind={kind} year={tmdbYear(c)} posterPath={c.poster_path} size="w154" radius={6} />
              <span style={{ fontSize: 12, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{tmdbTitle(c)}</span>
              <span style={{ fontFamily: font.mono, fontSize: 11, color: color.softInk }}>{tmdbYear(c) ?? '–'}</span>
            </button>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        <button type="button" disabled={busy} onClick={() => void pick(null)} style={btn.link}>
          Kihagyás
        </button>
        <button type="button" onClick={() => setKind(other)} style={btn.link}>
          Keresés a {other === 'movie' ? 'filmek' : 'sorozatok'} között
        </button>
      </div>
    </div>
  )
}
