import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { color } from '../../theme'
import { useWatch } from '../../stores/watch'
import { EmptyState, Skeleton } from '../../components/primitives'
import { tmdb, tmdbErrorText } from '../../lib/tmdb'
import { VERDICTS, displayTitle, progressOf, tmdbKey, tmdbKind, type TmdbItem } from '../../lib/watch'
import { ResultRow, SectionTitle, Tag, TmdbProblem, TmdbRow, WatchNotice, clip, fieldStyle, useLibraryIndex, useScrollMemory } from './shared'

// One search box over the household's own library and everything on TMDB.
// Library matches always come first, marked with their status and verdict.

const STATUS_LABEL = { todo: 'Not started', progress: 'In progress', watched: 'Watched', abandoned: 'Abandoned' } as const

export function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [text, setText] = useState(q)
  const titles = useWatch((s) => s.titles)
  const seen = useWatch((s) => s.seen)
  const dismissed = useWatch((s) => s.dismissed)
  const index = useLibraryIndex()

  // The address carries the query, so coming back from a title restores it.
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() !== q) setParams(text.trim() ? { q: text.trim() } : {}, { replace: true })
    }, 350)
    return () => clearTimeout(t)
  }, [text, q, setParams])

  const [remote, setRemote] = useState<{ q: string; items: TmdbItem[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (q.length < 2) return
    let alive = true
    setError(null)
    tmdb.search(q).then(
      (r) => alive && setRemote({ q, items: r.results ?? [] }),
      (e) => alive && setError(tmdbErrorText(e)),
    )
    return () => {
      alive = false
    }
  }, [q])

  const mine = useMemo(() => {
    const needle = q.toLowerCase()
    if (needle.length < 2) return []
    const hits = titles.filter((t) => !t.removedAt && t.title.toLowerCase().includes(needle))
    const more = titles.filter((t) => !t.removedAt && !hits.includes(t) && `${t.description} ${t.genre}`.toLowerCase().includes(needle))
    return [...hits, ...more].slice(0, 20)
  }, [titles, q])

  const fresh = remote && remote.q === q ? remote.items : null
  const others = useMemo(
    () =>
      (fresh ?? [])
        .map((item) => ({ item, kind: tmdbKind(item) }))
        .filter((r): r is { item: TmdbItem; kind: 'movie' | 'tv' } => r.kind != null && !index.has(tmdbKey(r.kind, r.item.id))),
    [fresh, index],
  )

  useScrollMemory(`search:${q}`, q.length < 2 || fresh != null || error != null)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 760 }}>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Film or series title"
        aria-label="Search the library and TMDB"
        autoComplete="off"
        autoFocus={!q}
        style={{ ...fieldStyle, height: 46, fontSize: 16 }}
      />

      {q.length < 2 ? (
        <EmptyState title="Type at least two letters." />
      ) : (
        <>
          {mine.length > 0 && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <SectionTitle count={mine.length}>In the library</SectionTitle>
              {mine.map((t) => {
                const p = progressOf(t, seen[t.id])
                const verdict = VERDICTS.find((v) => v.id === t.verdict)
                return (
                  <ResultRow
                    key={t.id}
                    to={`/cinema/title/${t.id}`}
                    title={displayTitle(t)}
                    coverTitle={t.title}
                    kind={t.kind}
                    year={t.year}
                    posterPath={t.posterPath}
                    seed={t.legacyId ?? String(t.tmdbId ?? t.id)}
                    note={clip(t.description)}
                    tags={
                      <>
                        <Tag tone={p.status === 'watched' ? color.sell : p.status === 'progress' ? color.keep : color.softInk}>{STATUS_LABEL[p.status]}</Tag>
                        {verdict && <Tag tone={t.verdict === 'no' ? color.throw : color.give}>{verdict.label}</Tag>}
                      </>
                    }
                  />
                )
              })}
            </section>
          )}

          <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <SectionTitle count={fresh ? others.length : undefined}>TMDB</SectionTitle>
            {error ? (
              <TmdbProblem error={error} />
            ) : !fresh ? (
              <>
                <Skeleton h={124} r={12} />
                <Skeleton h={124} r={12} />
              </>
            ) : others.length === 0 ? (
              <EmptyState title={mine.length ? 'Nothing else on TMDB.' : 'No results.'} />
            ) : (
              others.map(({ item, kind }) => (
                <TmdbRow key={tmdbKey(kind, item.id)} item={item} kind={kind} inLibrary={undefined} note={dismissed[tmdbKey(kind, item.id)] ? 'Earlier: not interested' : undefined} />
              ))
            )}
          </section>
        </>
      )}
      <WatchNotice />
    </div>
  )
}
