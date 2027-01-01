import { useEffect, useMemo, useState } from 'react'
import { useWatch } from '../../stores/watch'
import { EmptyState, Skeleton } from '../../components/primitives'
import { helpFor } from '../../components/Help'
import { watchHelp } from '../../help/watch'
import { tmdb, tmdbErrorText } from '../../lib/tmdb'
import { MIN_SEEDS, rankRecommendations, tmdbKey, tmdbKind, type Kind, type Recommendation, type Seed, type TmdbItem, type WatchTitle } from '../../lib/watch'
import { SectionTitle, TmdbProblem, TmdbRow, WatchNotice, useScrollMemory } from './shared'

const WatchHelp = helpFor(watchHelp)

// "For us": recommendations built from the household's own verdicts
// (INVARIANT [WATCH-03]). Computed on request from the verdicts and TMDB's
// per-title recommendation lists, which the server caches for a week.

const MAX_PER_VERDICT = 15
const SHOWN = 40

export function ForUs() {
  const titles = useWatch((s) => s.titles)
  const dismissed = useWatch((s) => s.dismissed)
  const ready = useWatch((s) => s.ready)

  // Newest verdicts first, so a long list of Liked titles cannot crowd out
  // what was rated lately.
  const rated = useMemo(() => {
    const pick = (v: WatchTitle['verdict']) =>
      titles
        .filter((t) => !t.removedAt && t.tmdbId != null && t.verdict === v)
        .sort((a, b) => b.id - a.id)
        .slice(0, MAX_PER_VERDICT)
    return { love: pick('love'), like: pick('like'), no: pick('no') }
  }, [titles])
  const positive = rated.love.length + rated.like.length
  const seedKey = [...rated.love, ...rated.like, ...rated.no].map((t) => `${t.id}:${t.verdict}`).join(',')

  const [seeds, setSeeds] = useState<{ key: string; seeds: Seed[] } | null>(null)
  const [trending, setTrending] = useState<TmdbItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const enough = positive >= MIN_SEEDS

  useEffect(() => {
    if (!ready) return
    let alive = true
    setError(null)
    if (!enough) {
      tmdb.trending().then(
        (r) => alive && setTrending(r.results ?? []),
        (e) => alive && setError(tmdbErrorText(e)),
      )
      return () => {
        alive = false
      }
    }
    const all = [...rated.love, ...rated.like, ...rated.no]
    Promise.allSettled(all.map((t) => tmdb.recommendations(t.kind, t.tmdbId!))).then((results) => {
      if (!alive) return
      const out: Seed[] = []
      results.forEach((r, i) => {
        if (r.status === 'fulfilled') out.push({ title: all[i].title, verdict: all[i].verdict!, kind: all[i].kind, recs: r.value.results ?? [] })
      })
      if (!out.length) {
        const first = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
        setError(tmdbErrorText(first?.reason))
      } else setSeeds({ key: seedKey, seeds: out })
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, enough, seedKey])

  const excluded = useMemo(() => {
    const s = new Set<string>(Object.keys(dismissed))
    // Removed titles count too: they were taken out on purpose.
    for (const t of titles) if (t.tmdbId != null) s.add(tmdbKey(t.kind, t.tmdbId))
    return s
  }, [titles, dismissed])

  const recs: Recommendation[] | null = useMemo(
    () => (enough && seeds && seeds.key === seedKey ? rankRecommendations(seeds.seeds, excluded).slice(0, SHOWN) : null),
    [enough, seeds, seedKey, excluded],
  )
  const fallback = useMemo(
    () =>
      (trending ?? [])
        .map((item) => ({ item, kind: tmdbKind(item) }))
        .filter((r): r is { item: TmdbItem; kind: Kind } => r.kind != null && !excluded.has(tmdbKey(r.kind, r.item.id))),
    [trending, excluded],
  )

  useScrollMemory('forus', recs != null || trending != null || error != null)

  if (!ready) return <Skeleton h={124} r={12} />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 760 }}>
      <SectionTitle help={<WatchHelp id="watch.forus" />} count={recs?.length}>
        {enough ? 'Picked for us' : 'Trending now'}
      </SectionTitle>
      {!enough && <EmptyState title="Rate at least three titles." hint="Until then, this shows what is trending this week." />}
      {error ? (
        <TmdbProblem error={error} />
      ) : enough ? (
        !recs ? (
          <Loading />
        ) : recs.length === 0 ? (
          <EmptyState title="No new suggestions right now." />
        ) : (
          recs.map((r) => <TmdbRow key={tmdbKey(r.kind, r.item.id)} item={r.item} kind={r.kind} note={r.reason} inLibrary={undefined} />)
        )
      ) : !trending ? (
        <Loading />
      ) : (
        fallback.map(({ item, kind }) => <TmdbRow key={tmdbKey(kind, item.id)} item={item} kind={kind} inLibrary={undefined} />)
      )}
      <WatchNotice />
    </div>
  )
}

function Loading() {
  return (
    <>
      <Skeleton h={124} r={12} />
      <Skeleton h={124} r={12} />
      <Skeleton h={124} r={12} />
    </>
  )
}
