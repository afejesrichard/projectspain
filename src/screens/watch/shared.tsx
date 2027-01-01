import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { color, font, hexA } from '../../theme'
import { IconCheck, IconHeart, IconThumb } from '../../components/icons'
import { useWatch } from '../../stores/watch'
import {
  KIND_LABEL,
  coverArt,
  posterUrl,
  scoreGrade,
  tmdbTitle,
  tmdbDisplayTitle,
  displayTitle,
  seasonsLabel,
  tmdbYear,
  type Kind,
  type Progress,
  type TmdbItem,
  type Verdict,
  type WatchTitle,
} from '../../lib/watch'

// Shared pieces of the Watch screens: the 2:3 cover (TMDB poster, or the
// generated typographic cover when there is none), list rows and buttons.

export const GRADE_COLOR = { good: color.sell, mid: color.give, low: color.throw } as const

function pattern(i: number, fg: string): React.CSSProperties {
  const a = hexA(fg, 0.22)
  const b = hexA(fg, 0.14)
  switch (i) {
    case 0:
      return { background: `radial-gradient(circle at 82% 16%, ${a} 0 27%, transparent 27.5%)` }
    case 1:
      return { background: `repeating-linear-gradient(135deg, ${b} 0 9%, transparent 9% 18%)`, clipPath: 'polygon(0 0,100% 0,100% 34%,0 52%)' }
    case 2:
      return { background: `linear-gradient(${a},${a}) 0 0/100% 5% no-repeat, linear-gradient(${a},${a}) 0 8%/100% 1.8% no-repeat` }
    case 3:
      return { background: 'linear-gradient(to top, rgba(0,0,0,0.22) 0 46%, transparent 46%)' }
    case 4:
      return { background: `radial-gradient(${a} 18%, transparent 20%) 0 0/9% 6%`, clipPath: 'inset(0 0 58% 0)' }
    default:
      return { border: `3px solid ${a}`, inset: '5%', borderRadius: 2 }
  }
}

export function Cover({
  title,
  seed,
  kind,
  year,
  posterPath,
  size = 'w342',
  radius = 8,
  eager = false,
  children,
}: {
  title: string
  seed: string
  kind: Kind
  year: number | null
  posterPath: string | null | undefined
  size?: 'w154' | 'w342' | 'w500'
  radius?: number
  eager?: boolean
  children?: React.ReactNode
}) {
  const [failed, setFailed] = useState(false)
  const url = failed ? null : posterUrl(posterPath, size)
  const art = coverArt(seed, title)
  return (
    <div
      style={{
        position: 'relative',
        aspectRatio: '2/3',
        borderRadius: radius,
        overflow: 'hidden',
        background: art.bg,
        color: art.fg,
        containerType: 'inline-size',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: art.top ? 'flex-start' : 'flex-end',
        padding: '9%',
        paddingTop: art.top ? '24%' : '9%',
        boxShadow: `0 8px 18px -10px ${color.shadow}`,
      }}
    >
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...pattern(art.pattern, art.fg) }} />
      <div
        aria-hidden={!!url}
        style={{
          position: 'relative',
          fontFamily: font.display,
          fontWeight: 700,
          fontSize: `${art.fontCqi.toFixed(1)}cqi`,
          lineHeight: 0.95,
          letterSpacing: '-0.02em',
          textTransform: 'uppercase',
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </div>
      <div aria-hidden style={{ position: 'relative', marginTop: '5cqi', fontFamily: font.mono, fontSize: '6.2cqi', letterSpacing: '0.06em', textTransform: 'uppercase', opacity: 0.85 }}>
        {KIND_LABEL[kind]}
        {year ? ` · ${year}` : ''}
      </div>
      {url && (
        <img
          src={url}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: art.bg }}
        />
      )}
      {children}
    </div>
  )
}

export function VerdictIcon({ verdict, size = 14 }: { verdict: Verdict; size?: number }) {
  if (verdict === 'love') return <IconHeart size={size} />
  return <IconThumb size={size} down={verdict === 'no'} />
}

const badge: React.CSSProperties = {
  position: 'absolute',
  display: 'grid',
  placeItems: 'center',
  background: 'rgba(8,10,14,0.84)',
  color: '#fff',
}

// A library title on the wall of covers.
export function TitleCard({ title: t, progress: p, onOpen }: { title: WatchTitle; progress: Progress; onOpen?: () => void }) {
  const right =
    p.status === 'progress' && p.total
      ? `${p.done}/${p.total}`
      : t.kind === 'tv'
        ? t.seasons.length
          ? seasonsLabel(t.seasons.length)
          : ''
        : t.runtimeMin
          ? `${Math.floor(t.runtimeMin / 60)}:${String(t.runtimeMin % 60).padStart(2, '0')}`
          : ''
  const state = p.status === 'watched' ? ', watched' : p.status === 'progress' ? ', in progress' : p.status === 'abandoned' ? ', abandoned' : ''
  return (
    <Link
      to={`/cinema/title/${t.id}`}
      onClick={onOpen}
      aria-label={`${displayTitle(t)}${state}`}
      className="mf-card-cv"
      style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, color: 'inherit', textDecoration: 'none' }}
    >
      <div style={{ filter: p.status === 'watched' ? 'saturate(0.5) brightness(0.8)' : undefined }}>
        <Cover title={t.title} seed={t.legacyId ?? String(t.tmdbId ?? t.id)} kind={t.kind} year={t.year} posterPath={t.posterPath}>
          {t.tmdbRating != null && t.tmdbRating > 0 && (
            <span style={{ ...badge, top: '5%', left: '6%', display: 'flex', alignItems: 'center', gap: 4, borderRadius: 99, padding: '3px 7px 3px 6px', fontSize: 10.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: GRADE_COLOR[scoreGrade(t.tmdbRating * 10)] }} />
              {t.tmdbRating.toFixed(1)}
            </span>
          )}
          {p.status === 'watched' && (
            <span style={{ ...badge, top: '5%', right: '6%', width: 22, height: 22, borderRadius: '50%', background: '#fff', color: '#111' }}>
              <IconCheck size={13} strokeWidth={3} />
            </span>
          )}
          {t.verdict && (
            <span style={{ ...badge, right: '6%', bottom: p.status === 'progress' ? 'calc(5% + 4px)' : '5%', width: 22, height: 22, borderRadius: '50%' }}>
              <VerdictIcon verdict={t.verdict} size={12} />
            </span>
          )}
          {p.status === 'progress' && p.total > 0 && (
            <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: 'rgba(0,0,0,0.45)' }}>
              <span style={{ display: 'block', height: '100%', width: `${Math.round((100 * p.done) / p.total)}%`, background: '#fff' }} />
            </span>
          )}
        </Cover>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, lineHeight: 1.3, color: color.softInk }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{displayTitle(t)}</span>
        {right && <span style={{ fontFamily: font.mono, fontSize: 11, color: color.mutedInk, whiteSpace: 'nowrap' }}>{right}</span>}
      </div>
    </Link>
  )
}

// A row in a list of results: small cover, title, a line of facts, and
// whatever the list adds on the right or underneath.
export function ResultRow({
  to,
  title,
  coverTitle,
  kind,
  year,
  posterPath,
  seed,
  note,
  tags,
  children,
}: {
  to: string
  title: string
  // the short title drawn on a generated cover, when `title` carries the original in brackets
  coverTitle?: string
  kind: Kind
  year: number | null
  posterPath: string | null | undefined
  seed: string
  note?: string | null
  tags?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '68px minmax(0,1fr)', gap: 12, padding: 10, border: `1px solid ${color.line}`, borderRadius: 12, background: color.cardWhite }}>
      <Link to={to} aria-label={title} style={{ display: 'block' }}>
        <Cover title={coverTitle ?? title} seed={seed} kind={kind} year={year} posterPath={posterPath} size="w154" radius={6} />
      </Link>
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Link to={to} style={{ color: color.ink, fontFamily: font.display, fontWeight: 700, fontSize: 16, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
          {title}
        </Link>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 8px', fontFamily: font.mono, fontSize: 11.5, color: color.softInk }}>
          <span>
            {KIND_LABEL[kind]}
            {year ? ` · ${year}` : ''}
          </span>
          {tags}
        </div>
        {note && <div style={{ fontSize: 12.5, color: color.mutedInk, lineHeight: 1.4 }}>{note}</div>}
        {children && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto', paddingTop: 6 }}>{children}</div>}
      </div>
    </div>
  )
}

export function Tag({ children, tone = color.softInk }: { children: React.ReactNode; tone?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontFamily: font.mono, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: tone, border: `1px solid ${hexA(tone, 0.55)}`, borderRadius: 5, padding: '1px 6px' }}>
      {children}
    </span>
  )
}

const btnBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 7,
  minHeight: 38,
  padding: '0 14px',
  borderRadius: 9,
  fontSize: 13.5,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
}

export const btn = {
  primary: { ...btnBase, border: 'none', background: color.ink, color: color.paper } as React.CSSProperties,
  quiet: { ...btnBase, border: `1px solid ${color.line}`, background: color.cardWhite, color: color.ink } as React.CSSProperties,
  danger: { ...btnBase, border: `1px solid ${color.line}`, background: color.cardWhite, color: color.throw } as React.CSSProperties,
  link: { border: 'none', background: 'none', padding: 0, color: color.keep, fontSize: 13, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' } as React.CSSProperties,
}

export function disabledStyle(disabled: boolean): React.CSSProperties {
  return disabled ? { opacity: 0.5, cursor: 'not-allowed' } : {}
}

export const fieldStyle: React.CSSProperties = {
  height: 40,
  minWidth: 0,
  border: `1px solid ${color.line}`,
  borderRadius: 9,
  background: color.cardWhite,
  color: color.ink,
  padding: '0 12px',
  fontSize: 14,
}

export function SectionTitle({ children, help, count }: { children: React.ReactNode; help?: React.ReactNode; count?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <h2 style={{ margin: 0, fontFamily: font.mono, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: color.softInk }}>
        {children}
        {count != null && <span style={{ color: color.faintInk }}> · {count}</span>}
      </h2>
      {help}
    </div>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex', padding: 3, borderRadius: 10, background: color.trackFill, gap: 2 }}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          style={{
            minHeight: 34,
            padding: '0 13px',
            borderRadius: 8,
            border: 'none',
            cursor: 'pointer',
            fontSize: 13.5,
            fontWeight: 600,
            background: value === o.id ? color.ink : 'transparent',
            color: value === o.id ? color.paper : color.mutedInk,
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// The store's one-line message after a failed save. Clears itself.
export function WatchNotice() {
  const notice = useWatch((s) => s.notice)
  const clear = useWatch((s) => s.clearNotice)
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(clear, 7000)
    return () => clearTimeout(t)
  }, [notice, clear])
  if (!notice) return null
  return (
    <div
      role="alert"
      onClick={clear}
      style={{
        position: 'fixed',
        left: '50%',
        bottom: 'calc(18px + env(safe-area-inset-bottom))',
        transform: 'translateX(-50%)',
        zIndex: 70,
        maxWidth: 'calc(100% - 32px)',
        padding: '10px 16px',
        borderRadius: 10,
        background: color.ink,
        color: color.paper,
        fontSize: 13.5,
        fontWeight: 500,
        boxShadow: `0 8px 24px ${color.shadow}`,
      }}
    >
      {notice}
    </div>
  )
}

// Add / not interested, for a TMDB title that is not in the library.
export function OfferActions({ kind, item, compact = false }: { kind: Kind; item: TmdbItem; compact?: boolean }) {
  const ready = useWatch((s) => s.ready)
  const dismiss = useWatch((s) => s.dismiss)
  const [busy, setBusy] = useState(false)
  const add = async () => {
    setBusy(true)
    try {
      const { tmdb } = await import('../../lib/tmdb')
      const d = await tmdb.details(kind, item.id)
      await useWatch.getState().addFromTmdb(kind, d)
    } catch {
      useWatch.setState({ notice: 'The title could not be added. Try again.' })
    } finally {
      setBusy(false)
    }
  }
  const off = !ready || busy
  const small = compact ? { minHeight: 34, padding: '0 11px', fontSize: 13 } : {}
  return (
    <>
      <button type="button" onClick={add} disabled={off} style={{ ...btn.primary, ...small, ...disabledStyle(off) }}>
        {busy ? 'Adding…' : 'Add'}
      </button>
      <button type="button" onClick={() => dismiss(kind, item.id)} disabled={off} style={{ ...btn.quiet, ...small, ...disabledStyle(off) }}>
        Not interested
      </button>
    </>
  )
}

// A TMDB list entry: marked when it is already in the library, offered with
// Add and Not interested otherwise.
export function TmdbRow({ item, kind, note, inLibrary }: { item: TmdbItem; kind: Kind; note?: string | null; inLibrary: WatchTitle | undefined }) {
  const title = tmdbDisplayTitle(item)
  return (
    <ResultRow
      to={inLibrary ? `/cinema/title/${inLibrary.id}` : `/cinema/tmdb/${kind}/${item.id}`}
      title={title}
      coverTitle={tmdbTitle(item)}
      kind={kind}
      year={tmdbYear(item)}
      posterPath={item.poster_path}
      seed={`${kind}-${item.id}`}
      note={note ?? clip(item.overview)}
      tags={inLibrary ? <Tag tone={color.sell}>In the library</Tag> : item.vote_average ? <span>★ {item.vote_average.toFixed(1)}</span> : null}
    >
      {!inLibrary && <OfferActions kind={kind} item={item} compact />}
    </ResultRow>
  )
}

export function clip(s: string | undefined | null, max = 120): string | null {
  if (!s) return null
  if (s.length <= max) return s
  const cut = s.slice(0, max)
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)) + '…'
}

// Library titles by their TMDB identity, for "already in the library" marks.
export function useLibraryIndex(): Map<string, WatchTitle> {
  const titles = useWatch((s) => s.titles)
  return useMemo(() => build(titles), [titles])
}

function build(titles: WatchTitle[]): Map<string, WatchTitle> {
  const m = new Map<string, WatchTitle>()
  for (const t of titles) if (t.tmdbId != null && !t.removedAt) m.set(`${t.kind}:${t.tmdbId}`, t)
  return m
}

// Lists keep their scroll position while a title is open, so coming back
// lands where the person left.
const scrollMemory = new Map<string, number>()

export function useScrollMemory(key: string, ready: boolean): void {
  useLayoutEffect(() => {
    if (!ready) return
    const y = scrollMemory.get(key)
    if (y) window.scrollTo(0, y)
    const onScroll = () => scrollMemory.set(key, window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [key, ready])
}

export function TmdbProblem({ error }: { error: string }) {
  return (
    <div role="status" style={{ border: `1px dashed ${color.line}`, borderRadius: 12, padding: '18px 16px', color: color.mutedInk, fontSize: 13.5, background: hexA(color.line, 0.12) }}>
      {error}
    </div>
  )
}
