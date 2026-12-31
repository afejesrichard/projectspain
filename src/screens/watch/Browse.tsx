import { useEffect, useMemo, useState } from 'react'
import { color } from '../../theme'
import { useWatch } from '../../stores/watch'
import { EmptyState, Skeleton, Chip } from '../../components/primitives'
import { helpFor } from '../../components/Help'
import { watchHelp } from '../../help/watch'
import { tmdb, tmdbErrorText } from '../../lib/tmdb'
import { REGION, isoDaysFrom, tmdbKey, type Kind, type TmdbItem, type TmdbProvider } from '../../lib/watch'
import { SectionTitle, Segmented, TmdbProblem, TmdbRow, WatchNotice, useLibraryIndex, useScrollMemory } from './shared'

const WatchHelp = helpFor(watchHelp)

// New films and new series that are not in the library yet. Titles already in
// the library are marked and not offered again; dismissed ones stay hidden.

interface BrowseState {
  kind: Kind
  streaming: boolean
  providers: number[]
}

// Remembered while the app is open, so coming back from a title keeps the tab.
let memory: BrowseState = { kind: 'movie', streaming: false, providers: [] }

interface Section {
  title: string
  items: TmdbItem[]
}

async function loadSections(s: BrowseState): Promise<Section[]> {
  const today = isoDaysFrom(0)
  if (s.streaming) {
    const base = {
      watch_region: REGION,
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
      ...(s.providers.length ? { with_watch_providers: s.providers.join('|') } : {}),
    }
    if (s.kind === 'movie') {
      const [recent, older] = await Promise.all([
        tmdb.discover('movie', { ...base, 'primary_release_date.gte': isoDaysFrom(-120), 'primary_release_date.lte': today }),
        tmdb.discover('movie', { ...base, 'primary_release_date.gte': isoDaysFrom(-365), 'primary_release_date.lte': isoDaysFrom(-121) }),
      ])
      return [
        { title: 'Friss filmek streamingen', items: recent.results ?? [] },
        { title: 'Az elmúlt évből', items: older.results ?? [] },
      ]
    }
    const [airing, premiered] = await Promise.all([
      tmdb.discover('tv', { ...base, 'air_date.gte': isoDaysFrom(-21), 'air_date.lte': isoDaysFrom(7) }),
      tmdb.discover('tv', { ...base, 'first_air_date.gte': isoDaysFrom(-180), 'first_air_date.lte': today }),
    ])
    return [
      { title: 'Most fut streamingen', items: airing.results ?? [] },
      { title: 'Nemrég indult', items: premiered.results ?? [] },
    ]
  }
  if (s.kind === 'movie') {
    const [now, soon] = await Promise.all([tmdb.nowPlaying(), tmdb.upcoming()])
    return [
      { title: 'Most megjelent', items: now.results ?? [] },
      { title: 'Hamarosan', items: (soon.results ?? []).filter((m) => !m.release_date || m.release_date >= today) },
    ]
  }
  const [airing, premiered] = await Promise.all([
    tmdb.onTheAir(),
    tmdb.discover('tv', { sort_by: 'popularity.desc', 'first_air_date.gte': isoDaysFrom(-90), 'first_air_date.lte': today }),
  ])
  return [
    { title: 'Most fut', items: airing.results ?? [] },
    { title: 'Nemrég indult', items: premiered.results ?? [] },
  ]
}

export function Browse() {
  const [state, setState] = useState<BrowseState>(memory)
  const update = (patch: Partial<BrowseState>) =>
    setState((s) => {
      memory = { ...s, ...patch }
      return memory
    })
  const dismissed = useWatch((s) => s.dismissed)
  const index = useLibraryIndex()

  const key = JSON.stringify(state)
  const [loaded, setLoaded] = useState<{ key: string; sections: Section[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    setError(null)
    loadSections(state).then(
      (sections) => alive && setLoaded({ key, sections }),
      (e) => alive && setError(tmdbErrorText(e)),
    )
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // The services offered in Spain, for the filter under the streaming toggle.
  const [services, setServices] = useState<Record<Kind, TmdbProvider[]>>({ movie: [], tv: [] })
  useEffect(() => {
    if (!state.streaming || services[state.kind].length) return
    let alive = true
    tmdb.providers(state.kind).then(
      (r) => {
        if (!alive) return
        const list = (r.results ?? []).slice().sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999)).slice(0, 16)
        setServices((s) => ({ ...s, [state.kind]: list }))
      },
      () => {
        /* the toggle still works without the per-service filter */
      },
    )
    return () => {
      alive = false
    }
  }, [state.streaming, state.kind, services])

  const sections = useMemo(() => {
    if (!loaded || loaded.key !== key) return null
    const shown = new Set<string>()
    return loaded.sections.map((sec) => ({
      title: sec.title,
      items: sec.items.filter((item) => {
        const k = tmdbKey(state.kind, item.id)
        if (dismissed[k] || shown.has(k)) return false
        shown.add(k)
        return true
      }),
    }))
  }, [loaded, key, dismissed, state.kind])

  useScrollMemory(`browse:${key}`, sections != null || error != null)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 760 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        <Segmented<Kind>
          label="Típus"
          value={state.kind}
          onChange={(kind) => update({ kind, providers: [] })}
          options={[
            { id: 'movie', label: 'Filmek' },
            { id: 'tv', label: 'Sorozatok' },
          ]}
        />
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, fontSize: 13.5, fontWeight: 500, color: color.mutedInk, cursor: 'pointer' }}>
          <input type="checkbox" checked={state.streaming} onChange={(e) => update({ streaming: e.target.checked, providers: [] })} style={{ width: 18, height: 18, accentColor: color.keep }} />
          Csak ami Spanyolországban streamelhető
        </label>
        <WatchHelp id="watch.browse" />
      </div>

      {state.streaming && services[state.kind].length > 0 && (
        <div className="mf-scroll-x" role="group" aria-label="Szolgáltatók" style={{ display: 'flex', gap: 6, margin: '0 -16px', padding: '0 16px' }}>
          {services[state.kind].map((p) => {
            const on = state.providers.includes(p.provider_id)
            return (
              <Chip key={p.provider_id} active={on} onClick={() => update({ providers: on ? state.providers.filter((id) => id !== p.provider_id) : [...state.providers, p.provider_id] })}>
                {p.provider_name}
              </Chip>
            )
          })}
        </div>
      )}

      {error ? (
        <TmdbProblem error={error} />
      ) : !sections ? (
        <>
          <Skeleton h={124} r={12} />
          <Skeleton h={124} r={12} />
          <Skeleton h={124} r={12} />
        </>
      ) : sections.every((s) => s.items.length === 0) ? (
        <EmptyState title="Most nincs mit mutatni ezekkel a szűrőkkel." />
      ) : (
        sections.map(
          (sec) =>
            sec.items.length > 0 && (
              <section key={sec.title} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <SectionTitle count={sec.items.length}>{sec.title}</SectionTitle>
                {sec.items.map((item) => (
                  <TmdbRow key={item.id} item={item} kind={state.kind} inLibrary={index.get(tmdbKey(state.kind, item.id))} />
                ))}
              </section>
            ),
        )
      )}
      <WatchNotice />
    </div>
  )
}
