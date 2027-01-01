import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { color, font, hexA } from '../../theme'
import { useWatch, type TitleEdit } from '../../stores/watch'
import { EmptyState, Skeleton } from '../../components/primitives'
import { IconCheck, IconPlay } from '../../components/icons'
import { helpFor } from '../../components/Help'
import { watchHelp } from '../../help/watch'
import { tmdb, tmdbErrorText } from '../../lib/tmdb'
import {
  KIND_LABEL,
  VERDICTS,
  epKey,
  fmtAirDate,
  fmtRuntime,
  isoToday,
  logoUrl,
  nextEpisode,
  pickTrailer,
  progressOf,
  releasedSeasons,
  scoreGrade,
  tmdbKey,
  tmdbTitle,
  justWatchUrl,
  foreignOriginal,
  seasonsLabel,
  tmdbYear,
  whereToWatch,
  youtubeEmbed,
  youtubeSearch,
  type Kind,
  type Seen,
  type TmdbDetails,
  type TmdbProvider,
  type TmdbSeason,
  type WatchTitle,
} from '../../lib/watch'
import { Cover, GRADE_COLOR, OfferActions, SectionTitle, VerdictIcon, WatchNotice, btn, disabledStyle, fieldStyle } from './shared'

const WatchHelp = helpFor(watchHelp)

// One detail view for both a library title and a TMDB title that is not in
// the library yet: description, scores, trailer and where to watch are the
// same; the library adds the verdict and watched controls, TMDB the Add button.

function useDetails(kind: Kind, tmdbId: number | null) {
  const [details, setDetails] = useState<TmdbDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (tmdbId == null) return
    let alive = true
    setError(null)
    tmdb.details(kind, tmdbId).then(
      (d) => alive && setDetails(d),
      (e) => alive && setError(tmdbErrorText(e)),
    )
    return () => {
      alive = false
    }
  }, [kind, tmdbId])
  return { details, error, loading: tmdbId != null && !details && !error }
}

export function LibraryDetail() {
  const { id } = useParams<{ id: string }>()
  const ready = useWatch((s) => s.ready)
  const failed = useWatch((s) => s.error)
  const title = useWatch((s) => s.titles.find((t) => t.id === Number(id)))
  const { details, error, loading } = useDetails(title?.kind ?? 'movie', title?.tmdbId ?? null)

  // Keep the stored poster and released episode counts current.
  useEffect(() => {
    if (title && details && details.id === title.tmdbId) useWatch.getState().syncFromTmdb(title.id, details)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [details, title?.id])

  if (!ready) return failed ? <EmptyState title="The library could not be loaded." /> : <DetailSkeleton />
  if (!title || title.removedAt) return <EmptyState title="This title is not in the library." />

  return (
    <Layout
      kind={title.kind}
      title={title.title}
      original={title.originalTitle}
      year={title.year}
      seed={title.legacyId ?? String(title.tmdbId ?? title.id)}
      posterPath={details?.poster_path ?? title.posterPath}
      meta={[KIND_LABEL[title.kind], title.year, title.kind === 'tv' ? (title.seasons.length ? seasonsLabel(title.seasons.length) : null) : fmtRuntime(title.runtimeMin), title.genre]}
      description={title.description || details?.overview || ''}
    >
      <Scores title={title} details={details} />
      <LibraryControls title={title} details={details} />
      <Trailer title={title.title} year={title.year} details={details} loading={loading} />
      <Providers title={title.title} details={details} loading={loading} error={error} />
      {title.tmdbId == null && (
        <p style={{ margin: 0, fontSize: 13, color: color.softInk }}>
          Not matched to TMDB. <Link to="/cinema/matching">Match it</Link>
        </p>
      )}
      <Manage title={title} />
      <WatchNotice />
    </Layout>
  )
}

export function TmdbDetail() {
  const params = useParams<{ kind: string; tmdbId: string }>()
  const kind: Kind | null = params.kind === 'movie' || params.kind === 'tv' ? params.kind : null
  const tmdbId = Number(params.tmdbId)
  const valid = kind != null && Number.isInteger(tmdbId) && tmdbId > 0
  const inLibrary = useWatch((s) => (valid ? s.titles.find((t) => t.kind === kind && t.tmdbId === tmdbId && !t.removedAt) : undefined))
  const dismissed = useWatch((s) => (valid ? !!s.dismissed[tmdbKey(kind!, tmdbId)] : false))
  const undismiss = useWatch((s) => s.undismiss)
  const { details, error, loading } = useDetails(kind ?? 'movie', valid ? tmdbId : null)

  if (!valid) return <Navigate to="/cinema" replace />
  // Added (here or on the other phone): the same view, now with its controls.
  if (inLibrary) return <Navigate to={`/cinema/title/${inLibrary.id}`} replace />
  if (error && !details) return <EmptyState title={error} />
  if (!details) return <DetailSkeleton />

  return (
    <Layout
      kind={kind!}
      title={tmdbTitle(details)}
      original={foreignOriginal(details)}
      year={tmdbYear(details)}
      seed={`${kind}-${tmdbId}`}
      posterPath={details.poster_path}
      meta={[KIND_LABEL[kind!], tmdbYear(details), kind === 'tv' ? (details.seasons?.filter((s) => s.season_number >= 1).length ? seasonsLabel(details.seasons!.filter((s) => s.season_number >= 1).length) : null) : fmtRuntime(details.runtime ?? null), details.genres?.[0]?.name]}
      description={details.overview ?? ''}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {dismissed ? (
          <button type="button" onClick={() => undismiss(kind!, tmdbId)} style={btn.quiet}>
            Interested after all
          </button>
        ) : (
          <OfferActions kind={kind!} item={details} />
        )}
      </div>
      <Scores title={null} details={details} />
      <Trailer title={tmdbTitle(details)} year={tmdbYear(details)} details={details} loading={loading} />
      <Providers title={tmdbTitle(details)} details={details} loading={loading} error={error} />
      <WatchNotice />
    </Layout>
  )
}

function DetailSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '112px 1fr', gap: 14 }}>
        <div className="mf-skeleton" style={{ aspectRatio: '2/3', borderRadius: 8 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Skeleton w="80%" h={28} />
          <Skeleton w="55%" h={14} />
        </div>
      </div>
      <Skeleton h={70} r={10} />
      <Skeleton h={120} r={10} />
    </div>
  )
}

function Layout({
  kind,
  title,
  original,
  year,
  seed,
  posterPath,
  meta,
  description,
  children,
}: {
  kind: Kind
  title: string
  year: number | null
  seed: string
  posterPath: string | null | undefined
  meta: (string | number | null | undefined)[]
  original?: string | null
  description: string
  children: React.ReactNode
}) {
  return (
    <article style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 760 }}>
      <header style={{ display: 'grid', gridTemplateColumns: 'minmax(96px,128px) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
        <Cover title={title} seed={seed} kind={kind} year={year} posterPath={posterPath} size="w500" eager />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontFamily: font.display, fontWeight: 700, fontSize: 26, lineHeight: 1.08, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>
            {title}
            {original && <span lang="" style={{ fontWeight: 500, color: color.mutedInk }}> ({original})</span>}
          </h1>
          <p style={{ margin: '8px 0 0', fontFamily: font.mono, fontSize: 12, color: color.softInk, lineHeight: 1.6 }}>{meta.filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      {description && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: color.mutedInk, maxWidth: '62ch' }}>{description}</p>}
      {children}
    </article>
  )
}

function Block({ title, help, children }: { title: string; help?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 16, borderTop: `1px solid ${color.line}` }}>
      <SectionTitle help={help}>{title}</SectionTitle>
      {children}
    </section>
  )
}

// --- Scores -----------------------------------------------------------------

function ScoreTile({ value, label, tone }: { value: string; label: string; tone: string }) {
  return (
    <div style={{ border: `1px solid ${color.line}`, borderRadius: 10, padding: '9px 14px', minWidth: 104, background: color.cardWhite }}>
      <b style={{ display: 'block', fontFamily: font.display, fontWeight: 700, fontSize: 28, lineHeight: 1, color: tone, fontVariantNumeric: 'tabular-nums' }}>{value}</b>
      <small style={{ fontFamily: font.mono, fontSize: 10.5, letterSpacing: '0.06em', textTransform: 'uppercase', color: color.softInk }}>{label}</small>
    </div>
  )
}

function Scores({ title, details }: { title: WatchTitle | null; details: TmdbDetails | null }) {
  const rating = details?.vote_average || title?.tmdbRating || null
  const tiles: React.ReactNode[] = []
  // TMDB leads: it is live and averaged over many voters. The Rotten Tomatoes
  // figures are an old snapshot and say so.
  if (rating) tiles.push(<ScoreTile key="t" value={rating.toFixed(1)} label="TMDB" tone={GRADE_COLOR[scoreGrade(rating * 10)]} />)
  if (title?.rtCritics != null) tiles.push(<ScoreTile key="c" value={`${title.rtCritics}%`} label="RT critics" tone={color.mutedInk} />)
  if (title?.rtAudience != null) tiles.push(<ScoreTile key="a" value={`${title.rtAudience}%`} label="RT audience" tone={color.mutedInk} />)
  if (!tiles.length) return null
  const hasRt = title?.rtCritics != null || title?.rtAudience != null
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      {tiles}
      {hasRt && <WatchHelp id="watch.scores" data={title?.scoresCheckedOn ?? null} />}
      {hasRt && title?.rtPath && /^[\w/.-]+$/.test(title.rtPath) && (
        <a href={`https://www.rottentomatoes.com/${title.rtPath}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600 }}>
          Rotten Tomatoes
        </a>
      )}
      {hasRt && <span style={{ fontFamily: font.mono, fontSize: 11.5, color: color.softInk }}>old snapshot</span>}
    </div>
  )
}

// --- Verdict and watched controls -------------------------------------------

function LibraryControls({ title, details }: { title: WatchTitle; details: TmdbDetails | null }) {
  const ready = useWatch((s) => s.ready)
  const seen = useWatch((s) => s.seen[title.id])
  const setVerdict = useWatch((s) => s.setVerdict)
  const setWatched = useWatch((s) => s.setWatched)
  const p = progressOf(title, seen)

  return (
    <>
      <Block title="Verdict" help={<WatchHelp id="watch.verdict" />}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {VERDICTS.map((v) => {
            const on = title.verdict === v.id
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={on}
                disabled={!ready}
                // Tapping the active verdict clears it.
                onClick={() => setVerdict(title.id, on ? null : v.id)}
                style={{
                  ...btn.quiet,
                  minHeight: 42,
                  borderRadius: 99,
                  background: on ? color.ink : color.cardWhite,
                  color: on ? color.paper : color.ink,
                  borderColor: on ? color.ink : color.line,
                  ...disabledStyle(!ready),
                }}
              >
                <VerdictIcon verdict={v.id} size={15} />
                {v.label}
              </button>
            )
          })}
        </div>
      </Block>

      {title.kind === 'movie' ? (
        <Block title="Watched">
          <button
            type="button"
            aria-pressed={title.watched}
            disabled={!ready}
            onClick={() => setWatched(title.id, !title.watched)}
            style={{ ...(title.watched ? btn.primary : btn.quiet), minHeight: 44, alignSelf: 'flex-start', ...disabledStyle(!ready) }}
          >
            {title.watched && <IconCheck size={15} />}
            {title.watched ? 'Watched' : 'Mark as watched'}
          </button>
          {!title.watched && <AbandonButton title={title} />}
        </Block>
      ) : (
        <Seasons title={title} details={details} seen={seen} status={p.status} />
      )}
    </>
  )
}

function Seasons({ title, details, seen, status }: { title: WatchTitle; details: TmdbDetails | null; seen: Seen | undefined; status: string }) {
  const ready = useWatch((s) => s.ready)
  const setEpisodes = useWatch((s) => s.setEpisodes)
  const setWatched = useWatch((s) => s.setWatched)
  const clearProgress = useWatch((s) => s.clearProgress)

  // TMDB's released counts when the title is matched, else the stored ones.
  const seasons = useMemo(() => {
    const live = details && details.id === title.tmdbId ? releasedSeasons(details, isoToday()) : []
    return live.length ? live : title.seasons
  }, [details, title.seasons, title.tmdbId])

  const next = nextEpisode(seasons, seen)
  const [open, setOpen] = useState<number | null>(null)
  const current = open ?? next?.season ?? (seasons.length ? 1 : null)

  const all: [number, number][] = []
  seasons.forEach((n, i) => {
    for (let e = 1; e <= (n ?? 0); e++) all.push([i + 1, e])
  })
  // Ticks that TMDB's season layout does not contain (e.g. an anime split
  // differently): kept, and listed for a person to decide.
  const strays = Object.keys(seen ?? {})
    .map((k) => k.split(':').map(Number) as [number, number])
    .filter(([s, e]) => !(seasons[s - 1] != null && e <= (seasons[s - 1] as number)))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const hasAny = !!seen && Object.keys(seen).length > 0

  return (
    <Block title="Seasons" help={<WatchHelp id="watch.episodes" />}>
      {seasons.length === 0 && <p style={{ margin: 0, fontSize: 13.5, color: color.softInk }}>No seasons are known for this series yet.</p>}
      {seasons.map((n, i) => (
        <Season
          key={i}
          title={title}
          number={i + 1}
          count={n}
          seen={seen}
          open={current === i + 1}
          onToggle={() => setOpen(current === i + 1 ? 0 : i + 1)}
          matched={details != null && details.id === title.tmdbId}
        />
      ))}
      {strays.length > 0 && (
        <div style={{ fontSize: 13, color: color.mutedInk, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span>Not in TMDB's season list: {strays.map(([s, e]) => `${s}×${e}`).join(', ')}</span>
          <button type="button" disabled={!ready} onClick={() => setEpisodes(title.id, strays, false)} style={btn.link}>
            Clear
          </button>
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            // The whole series: tick every released episode and set the flag,
            // so it stays watched even where an episode count is unknown.
            if (status === 'watched') return setWatched(title.id, false)
            setEpisodes(title.id, all, true)
            setWatched(title.id, true)
          }}
          aria-pressed={status === 'watched'}
          style={{ ...(status === 'watched' ? btn.primary : btn.quiet), ...disabledStyle(!ready) }}
        >
          {status === 'watched' && <IconCheck size={15} />}
          {status === 'watched' ? 'Whole series watched' : 'Mark whole series as watched'}
        </button>
        {status !== 'watched' && <AbandonButton title={title} />}
        {(hasAny || title.watched) && (
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              if (window.confirm('Clear every watched episode of this series?')) clearProgress(title.id)
            }}
            style={{ ...btn.danger, ...disabledStyle(!ready) }}
          >
            Clear progress
          </button>
        )}
      </div>
    </Block>
  )
}

function Season({
  title,
  number,
  count,
  seen,
  open,
  onToggle,
  matched,
}: {
  title: WatchTitle
  number: number
  count: number | null
  seen: Seen | undefined
  open: boolean
  onToggle: () => void
  matched: boolean
}) {
  const ready = useWatch((s) => s.ready)
  const setEpisodes = useWatch((s) => s.setEpisodes)
  const [data, setData] = useState<TmdbSeason | null>(null)

  // Episode titles and air dates arrive when the season is opened.
  useEffect(() => {
    if (!open || !matched || title.tmdbId == null || data) return
    let alive = true
    tmdb.season(title.tmdbId, number).then(
      (s) => alive && setData(s),
      () => {
        /* numbers alone still work */
      },
    )
    return () => {
      alive = false
    }
  }, [open, matched, title.tmdbId, number, data])

  const n = count ?? 0
  const done = Array.from({ length: n }, (_, i) => i + 1).filter((e) => seen?.[epKey(number, e)]).length
  const allDone = n > 0 && done === n
  const pairs: [number, number][] = Array.from({ length: n }, (_, i) => [number, i + 1])
  const today = isoToday()
  const upcoming = (data?.episodes ?? []).filter((e) => e.episode_number > n && e.air_date && e.air_date > today)
  const names = new Map((data?.episodes ?? []).map((e) => [e.episode_number, e]))

  return (
    <div style={{ border: `1px solid ${color.line}`, borderRadius: 12, background: color.cardWhite, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 12px 4px 4px' }}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 10, minHeight: 44, padding: '0 10px', border: 'none', background: 'none', color: color.ink, cursor: 'pointer', textAlign: 'left' }}
        >
          <span aria-hidden style={{ fontSize: 10, color: color.softInk, transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
          <strong style={{ fontFamily: font.display, fontWeight: 700, fontSize: 16 }}>Season {number}</strong>
          <span style={{ fontFamily: font.mono, fontSize: 12, color: allDone ? color.sell : color.softInk, fontVariantNumeric: 'tabular-nums' }}>{count ? `${done}/${count}` : 'episode count unknown'}</span>
        </button>
        {n > 0 && (
          <button type="button" disabled={!ready} onClick={() => setEpisodes(title.id, pairs, !allDone)} style={{ ...btn.link, ...disabledStyle(!ready) }}>
            {allDone ? 'Unmark season' : 'Mark season watched'}
          </button>
        )}
      </div>
      {open && n > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: '0 8px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {pairs.map(([, e]) => {
            const on = !!seen?.[epKey(number, e)]
            const info = names.get(e)
            return (
              <li key={e}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={!ready}
                  onClick={() => setEpisodes(title.id, [[number, e]], !on)}
                  style={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: '26px minmax(0,1fr) auto',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 44,
                    padding: '4px 8px',
                    border: 'none',
                    borderRadius: 8,
                    background: on ? hexA(color.keep, 0.14) : 'transparent',
                    color: color.ink,
                    cursor: 'pointer',
                    textAlign: 'left',
                    ...disabledStyle(!ready),
                  }}
                >
                  <span
                    aria-hidden
                    style={{ width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center', border: `1.5px solid ${on ? color.keep : color.faintInk}`, background: on ? color.keep : 'transparent', color: color.paper }}
                  >
                    {on && <IconCheck size={14} strokeWidth={3} />}
                  </span>
                  <span style={{ minWidth: 0, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span style={{ fontFamily: font.mono, fontSize: 12.5, color: color.softInk, marginRight: 8 }}>{e}.</span>
                    {info?.name || `Episode ${e}`}
                  </span>
                  <span style={{ fontFamily: font.mono, fontSize: 11, color: color.softInk, whiteSpace: 'nowrap' }}>{fmtAirDate(info?.air_date) ?? ''}</span>
                </button>
              </li>
            )
          })}
          {upcoming.map((e) => (
            <li key={`u${e.episode_number}`} style={{ display: 'grid', gridTemplateColumns: '26px minmax(0,1fr) auto', alignItems: 'center', gap: 10, minHeight: 40, padding: '4px 8px', color: color.softInk, fontSize: 14 }}>
              <span aria-hidden style={{ width: 24, height: 24, borderRadius: 7, border: `1.5px dashed ${color.faintInk}` }} />
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <span style={{ fontFamily: font.mono, fontSize: 12.5, marginRight: 8 }}>{e.episode_number}.</span>
                {e.name || `Episode ${e.episode_number}`}
              </span>
              <span style={{ fontFamily: font.mono, fontSize: 11, whiteSpace: 'nowrap' }}>{fmtAirDate(e.air_date)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// --- Trailer ----------------------------------------------------------------

// INVARIANT [WATCH-05] — trailers play only through the official YouTube
// embed, and the player is loaded only when the person taps play.
function Trailer({ title, year, details, loading }: { title: string; year: number | null; details: TmdbDetails | null; loading: boolean }) {
  const [playing, setPlaying] = useState(false)
  const trailer = pickTrailer(details?.videos?.results)
  return (
    <Block title="Trailer">
      {trailer ? (
        <div style={{ position: 'relative', aspectRatio: '16/9', borderRadius: 12, overflow: 'hidden', background: '#000', border: `1px solid ${color.line}` }}>
          {playing ? (
            <iframe
              src={youtubeEmbed(trailer.key)}
              title={`${title}: trailer`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setPlaying(true)}
              aria-label={`Play trailer: ${title}`}
              style={{ position: 'absolute', inset: 0, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, border: 'none', cursor: 'pointer', color: '#fff', background: `linear-gradient(135deg, ${color.shellPanel}, #000)` }}
            >
              <span style={{ width: 62, height: 62, borderRadius: '50%', display: 'grid', placeItems: 'center', background: color.ink, color: color.paper }}>
                <IconPlay size={26} />
              </span>
              <span style={{ fontFamily: font.mono, fontSize: 12, letterSpacing: '0.06em', color: color.shellMutedSoft, padding: '0 16px', textAlign: 'center' }}>{trailer.name || 'Trailer'}</span>
            </button>
          )}
        </div>
      ) : loading ? (
        <Skeleton h={48} r={10} />
      ) : (
        <a href={youtubeSearch(title, year)} target="_blank" rel="noreferrer" style={{ ...btn.quiet, alignSelf: 'flex-start', textDecoration: 'none' }}>
          <IconPlay size={14} />
          Find a trailer on YouTube
        </a>
      )}
    </Block>
  )
}

// --- Where to watch in Spain ------------------------------------------------

// Given up on: stays in the library, leaves Up next and the in-progress count.
function AbandonButton({ title }: { title: WatchTitle }) {
  const ready = useWatch((s) => s.ready)
  const setAbandoned = useWatch((s) => s.setAbandoned)
  return (
    <button
      type="button"
      aria-pressed={title.abandoned}
      disabled={!ready}
      onClick={() => setAbandoned(title.id, !title.abandoned)}
      style={{ ...btn.quiet, alignSelf: 'flex-start', ...(title.abandoned ? { background: color.throw, borderColor: color.throw, color: color.paper } : null), ...disabledStyle(!ready) }}
    >
      {title.abandoned ? 'Abandoned' : 'Abandon'}
    </button>
  )
}

function ProviderList({ label, list, href }: { label: string; list: TmdbProvider[]; href: string }) {
  if (!list.length) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontFamily: font.mono, fontSize: 11, color: color.softInk, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {list.map((p) => {
          const logo = logoUrl(p.logo_path)
          return (
            <li key={p.provider_id}>
              <a href={href} target="_blank" rel="noreferrer" aria-label={`${p.provider_name}: open on JustWatch`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 38, padding: '5px 11px 5px 5px', border: `1px solid ${color.line}`, borderRadius: 99, background: color.cardWhite, color: color.ink, fontSize: 13, fontWeight: 500, textDecoration: 'none' }}>
              {logo ? <img src={logo} alt="" width={26} height={26} loading="lazy" referrerPolicy="no-referrer" style={{ borderRadius: '50%' }} /> : <span style={{ width: 26 }} />}
              {p.provider_name}
              <span aria-hidden style={{ color: color.softInk }}>↗</span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Providers({ title, details, loading, error }: { title: string; details: TmdbDetails | null; loading: boolean; error: string | null }) {
  const w = details ? whereToWatch(details) : null
  const href = justWatchUrl(title)
  return (
    <Block title="Where to watch in Spain" help={<WatchHelp id="watch.providers" />}>
      {loading ? (
        <Skeleton h={40} r={10} />
      ) : error && !details ? (
        <p style={{ margin: 0, fontSize: 13.5, color: color.softInk }}>{error}</p>
      ) : !w ? (
        <p style={{ margin: 0, fontSize: 13.5, color: color.softInk }}>{details ? 'Not available on any Spanish service right now.' : 'Shows once the title is matched.'}</p>
      ) : (
        <>
          <ProviderList label="Stream" list={w.stream} href={href} />
          <ProviderList label="Rent" list={w.rent} href={href} />
          <ProviderList label="Buy" list={w.buy} href={href} />
          {/* TMDB sources this data from JustWatch and requires the credit. */}
          <p style={{ margin: 0, fontSize: 12, color: color.softInk }}>
            Source:{' '}
            <a href={href} target="_blank" rel="noreferrer">
              JustWatch
            </a>
          </p>
        </>
      )}
    </Block>
  )
}

// --- Edit and remove --------------------------------------------------------

function Manage({ title }: { title: WatchTitle }) {
  const ready = useWatch((s) => s.ready)
  const editTitle = useWatch((s) => s.editTitle)
  const removeTitle = useWatch((s) => s.removeTitle)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 16, borderTop: `1px solid ${color.line}` }}>
      {editing ? (
        <EditForm
          title={title}
          onCancel={() => setEditing(false)}
          onSave={(e) => {
            editTitle(title.id, e)
            setEditing(false)
          }}
        />
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" disabled={!ready} onClick={() => setEditing(true)} style={{ ...btn.quiet, ...disabledStyle(!ready) }}>
            Edit details
          </button>
          <button
            type="button"
            disabled={!ready}
            onClick={() => {
              if (!window.confirm(`Remove ${title.title} from the library? It can be restored later.`)) return
              removeTitle(title.id)
              navigate('/cinema')
            }}
            style={{ ...btn.danger, ...disabledStyle(!ready) }}
          >
            Remove
          </button>
        </div>
      )}
    </section>
  )
}

function pctOrNull(s: string): number | null {
  if (!s.trim()) return null
  const n = Math.round(Number(s))
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null
}

function EditForm({ title, onSave, onCancel }: { title: WatchTitle; onSave: (e: TitleEdit) => void; onCancel: () => void }) {
  const [name, setName] = useState(title.title)
  const [year, setYear] = useState(title.year?.toString() ?? '')
  const [genre, setGenre] = useState(title.genre)
  const [description, setDescription] = useState(title.description)
  const [critics, setCritics] = useState(title.rtCritics?.toString() ?? '')
  const [audience, setAudience] = useState(title.rtAudience?.toString() ?? '')
  const label: React.CSSProperties = { display: 'grid', gap: 4, fontSize: 12.5, fontWeight: 600, color: color.mutedInk }
  const full: React.CSSProperties = { ...fieldStyle, width: '100%', fontSize: 16 }

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault()
        if (!name.trim()) return
        const y = Number(year)
        onSave({
          title: name.trim(),
          year: year.trim() && Number.isInteger(y) && y > 1870 && y < 2200 ? y : null,
          genre: genre.trim(),
          description: description.trim(),
          rtCritics: pctOrNull(critics),
          rtAudience: pctOrNull(audience),
        })
      }}
      style={{ display: 'grid', gap: 12 }}
    >
      <label style={label}>
        Title
        <input value={name} onChange={(e) => setName(e.target.value)} required style={full} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={label}>
          Year
          <input value={year} onChange={(e) => setYear(e.target.value)} inputMode="numeric" style={full} />
        </label>
        <label style={label}>
          Genre
          <input value={genre} onChange={(e) => setGenre(e.target.value)} style={full} />
        </label>
      </div>
      <label style={label}>
        Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} style={{ ...full, height: 'auto', padding: '10px 12px', resize: 'vertical' }} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <label style={label}>
          Critics (%)
          <input value={critics} onChange={(e) => setCritics(e.target.value)} inputMode="numeric" style={full} />
        </label>
        <label style={label}>
          Audience (%)
          <input value={audience} onChange={(e) => setAudience(e.target.value)} inputMode="numeric" style={full} />
        </label>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" style={btn.primary}>
          Save
        </button>
        <button type="button" onClick={onCancel} style={btn.quiet}>
          Cancel
        </button>
      </div>
    </form>
  )
}
