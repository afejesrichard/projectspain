import { useState } from 'react'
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
      <h1 style={{ margin: 0, fontFamily: font.display, fontWeight: 700, fontSize: 24 }}>Névjegy és források</h1>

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
        <p style={p}>A plakátok, leírások, évad- és epizódadatok, előzetesek és ajánlások a The Movie Database-ből származnak. A képek a TMDB szerveréről töltődnek be.</p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>JustWatch</h2>
        <p style={p}>
          A „Hol nézhető Spanyolországban” adatok forrása a{' '}
          <a href="https://www.justwatch.com/es" target="_blank" rel="noreferrer">
            JustWatch
          </a>
          , a TMDB-n keresztül.
        </p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>Értékelések és előzetesek</h2>
        <p style={p}>A kritikusi és közönségpontszámok a Rotten Tomatoes egy rögzített napi állapotát mutatják; a később hozzáadott címeknél a TMDB értékelése látszik. Az előzetesek a YouTube hivatalos beágyazott lejátszójában indulnak.</p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={h}>Használat</h2>
        <p style={p}>Magáncélú, nem kereskedelmi alkalmazás egy háztartásnak. Nincs benne hirdetés, fizetés, elemzés vagy külső követőkód.</p>
      </section>
    </div>
  )
}
