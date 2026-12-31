import { color, font } from '../../theme'

// The Cinema Space mark: a planet that is also a play button, with a tilted
// orbit and one small moon. Drawn in currentColor so it works as the module
// icon; the lockup below colours it with the brand violet.
export function CinemaMark({ size = 24, style }: { size?: number; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden style={{ flex: '0 0 auto', ...style }}>
      {/* the far half of the orbit, behind the planet */}
      <path d="M3.4 20.6C1.9 17.9 6.3 13 13.2 9.700 20.1 6.400 27 5.900 28.600 8.600" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" opacity="0.45" transform="rotate(8 16 16)" />
      <circle cx="16" cy="16" r="8.200" fill="currentColor" />
      <path d="M13.700 12.300v7.400l6.300-3.700-6.300-3.700Z" fill={color.paper} />
      {/* the near half, in front */}
      <path d="M28.600 8.600c1.500 2.700-2.900 7.600-9.800 10.900S5 23.300 3.400 20.600" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" transform="rotate(8 16 16)" />
      <circle cx="27.300" cy="22.800" r="1.700" fill="currentColor" />
    </svg>
  )
}

// Mark plus wordmark. `size` is the height of the mark.
export function CinemaLockup({ size = 34, tagline = false }: { size?: number; tagline?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size * 0.32, minWidth: 0 }}>
      <CinemaMark size={size} style={{ color: color.cinema }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: size * 0.1, minWidth: 0 }}>
        <div role="img" aria-label="Cinema Space" style={{ display: 'flex', alignItems: 'baseline', gap: size * 0.2, lineHeight: 1, whiteSpace: 'nowrap' }}>
          <span style={{ fontFamily: font.display, fontWeight: 700, fontSize: size * 0.62, letterSpacing: '-0.02em', color: color.ink }}>Cinema</span>
          <span style={{ fontFamily: font.mono, fontWeight: 700, fontSize: size * 0.4, letterSpacing: '0.32em', textTransform: 'uppercase', color: color.cinema }}>Space</span>
        </div>
        {tagline && (
          <span style={{ fontFamily: font.mono, fontSize: Math.max(10, size * 0.28), letterSpacing: '0.08em', textTransform: 'uppercase', color: color.softInk, whiteSpace: 'nowrap' }}>Films and series in our orbit</span>
        )}
      </div>
    </div>
  )
}
