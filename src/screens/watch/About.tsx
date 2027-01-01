import { useState } from 'react'
import { CinemaLockup } from './Brand'
import { color, font } from '../../theme'

// Attribution the data sources require. TMDB's terms ask for its logo and the
// notice below; watch-provider data comes from JustWatch through TMDB and has
// to be credited wherever it is shown (the title view does that too).

const TMDB_LOGO = 'https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg'

export function About() {
  const [logo, setLogo] = useState(true)
  const p: React.CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.6, color: color.mutedInk, maxWidth: '62ch' }
  const h: React.CSSProperties = { margin: 0, fontFamily: font.mono, fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: color.softInk }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 760 }}>
      <CinemaLockup size={44} tagline />
      <h1 style={{ margin: 0, fontFamily: font.display, fontWeight: 700, fontSize: 24 }}>About and sources</h1>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>TMDB</h2>
        <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" aria-label="The Movie Database" style={{ alignSelf: 'flex-start' }}>
          {logo ? (
            <img src={TMDB_LOGO} alt="TMDB" width={132} height={17} referrerPolicy="no-referrer" onError={() => setLogo(false)} />
          ) : (
            <span style={{ fontFamily: font.display, fontWeight: 700, fontSize: 22, color: '#01b4e4' }}>TMDB</span>
          )}
        </a>
        <p style={p} lang="en">
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
        <p style={p}>Posters, descriptions, season and episode data, trailers and recommendations come from The Movie Database. Images load from TMDB's servers.</p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>JustWatch</h2>
        <p style={p}>
          The "Where to watch in Spain" data comes from{' '}
          <a href="https://www.justwatch.com/es" target="_blank" rel="noreferrer">
            JustWatch
          </a>
          , through TMDB.
        </p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>Scores and trailers</h2>
        <p style={p}>Covers and sorting use the live TMDB rating. The Rotten Tomatoes critic and audience figures on a title's page are an old snapshot carried over from the previous list. Trailers play in YouTube's official embedded player.</p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>Use</h2>
        <p style={p}>A private, non-commercial app for one household. No ads, payments, analytics or third-party trackers.</p>
      </section>
    </div>
  )
}
