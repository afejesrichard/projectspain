import { describe, expect, it } from 'vitest'
import {
  autoMatch,
  compareTitles,
  coverArt,
  epKey,
  hasNewEpisodes,
  matchesFilters,
  nextEpisode,
  normalizeTitle,
  pickTrailer,
  posterUrl,
  progressOf,
  rankRecommendations,
  foreignOriginal,
  tmdbDisplayTitle,
  displayTitle,
  releasedSeasons,
  tmdbKind,
  whereToWatch,
  DEFAULT_FILTERS,
  type Seen,
  type TmdbDetails,
  type TmdbItem,
  type WatchTitle,
} from './watch'

const seen = (...pairs: [number, number][]): Seen => Object.fromEntries(pairs.map(([s, e]) => [epKey(s, e), '2026-12-01T20:00:00Z']))

function title(patch: Partial<WatchTitle> = {}): WatchTitle {
  return {
    id: 1, legacyId: null, tmdbId: null, kind: 'tv', title: 'Sample', originalTitle: null, abandoned: false, year: 2020, genre: '', description: '',
    rtCritics: null, rtAudience: null, scoresCheckedOn: null, rtPath: null, runtimeMin: null, seasons: [], posterPath: null,
    tmdbRating: null, matchState: 'pending', watched: false, verdict: null, removedAt: null, createdAt: '2026-12-31T00:00:00Z',
    ...patch,
  }
}

describe('progressOf', () => {
  it('a film follows its watched flag', () => {
    expect(progressOf(title({ kind: 'movie' }), undefined).status).toBe('todo')
    expect(progressOf(title({ kind: 'movie', watched: true }), undefined).status).toBe('watched')
  })
  it('a series is in progress when some episodes are ticked', () => {
    const p = progressOf(title({ seasons: [3, 2] }), seen([1, 1], [1, 2]))
    expect(p).toEqual({ status: 'progress', done: 2, total: 5 })
  })
  it('a series is watched when every released episode is ticked', () => {
    expect(progressOf(title({ seasons: [2, 1] }), seen([1, 1], [1, 2], [2, 1])).status).toBe('watched')
  })
  it('an unknown season count keeps a fully ticked series in progress', () => {
    expect(progressOf(title({ seasons: [2, null] }), seen([1, 1], [1, 2])).status).toBe('progress')
  })
  it('the watched flag wins, and ticks outside the layout are not counted', () => {
    expect(progressOf(title({ seasons: [2], watched: true }), undefined).status).toBe('watched')
    expect(progressOf(title({ seasons: [2] }), seen([5, 9]))).toEqual({ status: 'progress', done: 0, total: 2 })
  })
})

describe('nextEpisode', () => {
  it('finds the first unticked released episode', () => {
    expect(nextEpisode([2, 3], seen([1, 1], [1, 2]))).toEqual({ season: 2, episode: 1 })
    expect(nextEpisode([2], seen([1, 2]))).toEqual({ season: 1, episode: 1 })
  })
  it('is null when caught up', () => {
    expect(nextEpisode([1], seen([1, 1]))).toBeNull()
  })
})

describe('library filters and sorting', () => {
  const a = title({ id: 1, title: '[Un]Well', rtCritics: 86, year: 2020 })
  const b = title({ id: 2, title: 'Alice', kind: 'movie', tmdbRating: 9.1, year: 2023, verdict: 'love', description: 'A card game' })
  it('sorts A to Z ignoring leading punctuation', () => {
    expect([a, b].sort((x, y) => compareTitles(x, y, 'az')).map((t) => t.id)).toEqual([2, 1])
  })
  it('sorts by TMDB rating, ignoring the Rotten Tomatoes snapshot, unrated last', () => {
    const c = title({ id: 3, title: 'Calibre', rtCritics: 100, tmdbRating: 6.5 })
    expect([a, c, b].sort((x, y) => compareTitles(x, y, 'tmdb')).map((t) => t.id)).toEqual([2, 3, 1])
  })
  it('filters by type, verdict and text', () => {
    const p = progressOf(b, undefined)
    expect(matchesFilters(b, p, { ...DEFAULT_FILTERS, type: 'tv' })).toBe(false)
    expect(matchesFilters(b, p, { ...DEFAULT_FILTERS, verdict: 'love', q: 'card' })).toBe(true)
    expect(matchesFilters(b, p, { ...DEFAULT_FILTERS, verdict: 'none' })).toBe(false)
    expect(matchesFilters(a, progressOf(a, undefined), { ...DEFAULT_FILTERS, verdict: 'none', status: 'todo' })).toBe(true)
  })
})

describe('covers and images', () => {
  it('gives the same title the same cover', () => {
    expect(coverArt('lupin', 'Lupin')).toEqual(coverArt('lupin', 'Lupin'))
    expect(coverArt('lupin', 'Lupin').fontCqi).toBeGreaterThan(coverArt('x', 'A Very Long Title That Needs Small Type Indeed').fontCqi)
  })
  it('builds poster URLs only from plain TMDB paths', () => {
    expect(posterUrl('/abc123.jpg')).toBe('https://image.tmdb.org/t/p/w342/abc123.jpg')
    expect(posterUrl('https://evil.example/x.jpg')).toBeNull()
    expect(posterUrl(null)).toBeNull()
  })
})

describe('TMDB helpers', () => {
  it('tells films, series and people apart', () => {
    expect(tmdbKind({ id: 1, media_type: 'person' })).toBeNull()
    expect(tmdbKind({ id: 1, media_type: 'tv' })).toBe('tv')
    expect(tmdbKind({ id: 1, title: 'X' })).toBe('movie')
    expect(tmdbKind({ id: 1 }, 'tv')).toBe('tv')
  })
  it('prefers an official YouTube trailer, then a teaser', () => {
    const v = (type: string, key: string, official = true, site = 'YouTube') => ({ type, key, official, site })
    expect(pickTrailer([v('Teaser', 'teaser1'), v('Trailer', 'fanmade', false), v('Trailer', 'official1')])?.key).toBe('official1')
    expect(pickTrailer([v('Featurette', 'feat123'), v('Teaser', 'teaser1')])?.key).toBe('teaser1')
    expect(pickTrailer([v('Trailer', 'vimeo123', true, 'Vimeo')])).toBeNull()
    expect(pickTrailer(undefined)).toBeNull()
  })
  it('counts only released episodes', () => {
    const d: TmdbDetails = {
      id: 1,
      seasons: [
        { season_number: 0, episode_count: 4 },
        { season_number: 1, episode_count: 8 },
        { season_number: 2, episode_count: 10 },
        { season_number: 3, episode_count: 8 },
      ],
      last_episode_to_air: { season_number: 2, episode_number: 6, air_date: '2026-12-20' },
    }
    expect(releasedSeasons(d, '2026-12-31')).toEqual([8, 6])
  })
  it('falls back to season air dates without a last episode', () => {
    const d: TmdbDetails = { id: 1, seasons: [{ season_number: 1, episode_count: 6, air_date: '2020-01-01' }, { season_number: 2, episode_count: 6, air_date: '2027-03-01' }] }
    expect(releasedSeasons(d, '2026-12-31')).toEqual([6])
  })
  it('flags episodes released since the last one watched', () => {
    const d: TmdbDetails = { id: 1, last_episode_to_air: { season_number: 1, episode_number: 3, air_date: '2026-12-20' } }
    expect(hasNewEpisodes(d, seen([1, 1], [1, 2]))).toBe(true)
    expect(hasNewEpisodes(d, seen([1, 3]))).toBe(false)
    expect(hasNewEpisodes({ id: 1, last_episode_to_air: { season_number: 1, episode_number: 3, air_date: '2026-11-01' } }, seen([1, 1]))).toBe(false)
    expect(hasNewEpisodes(d, undefined)).toBe(false)
  })
  it('reads the Spanish providers and nothing else', () => {
    const d: TmdbDetails = {
      id: 1,
      'watch/providers': { results: { ES: { link: 'https://www.themoviedb.org/x', flatrate: [{ provider_id: 8, provider_name: 'Netflix' }], ads: [{ provider_id: 8, provider_name: 'Netflix' }], rent: [{ provider_id: 2, provider_name: 'Apple TV' }] }, US: { flatrate: [{ provider_id: 15, provider_name: 'Hulu' }] } } },
    }
    const w = whereToWatch(d)!
    expect(w.stream.map((p) => p.provider_name)).toEqual(['Netflix'])
    expect(w.rent).toHaveLength(1)
    expect(whereToWatch({ id: 2, 'watch/providers': { results: { US: {} } } })).toBeNull()
  })
})

// INVARIANT [WATCH-02]
describe('autoMatch', () => {
  const r = (id: number, name: string, year: string, extra: Partial<TmdbItem> = {}): TmdbItem => ({ id, name, first_air_date: `${year}-05-01`, ...extra })
  it('normalises case, accents and punctuation', () => {
    expect(normalizeTitle('Élite: Short Stories!')).toBe('eliteshortstories')
    expect(normalizeTitle('Monica, O My Darling')).toBe(normalizeTitle('monica o my darling'))
  })
  it('accepts an exact title within a year either side', () => {
    expect(autoMatch('Lupin', 2021, 'tv', [r(1, 'Lupin', '2021')]).match?.id).toBe(1)
    expect(autoMatch('Lupin', 2020, 'tv', [r(1, 'Lupin', '2021')]).match?.id).toBe(1)
    expect(autoMatch('Lupin', 2018, 'tv', [r(1, 'Lupin', '2021')]).match).toBeNull()
  })
  it('matches on the original title too', () => {
    expect(autoMatch('La casa de papel', 2017, 'tv', [r(7, 'Money Heist', '2017', { original_name: 'La Casa de Papel' })]).match?.id).toBe(7)
  })
  it('refuses a near title, a missing year and the wrong kind', () => {
    expect(autoMatch('Safe', 2018, 'tv', [r(1, 'Safe House', '2018')]).match).toBeNull()
    expect(autoMatch('Safe', null, 'tv', [r(1, 'Safe', '2018')]).match).toBeNull()
    expect(autoMatch('Safe', 2018, 'tv', [{ id: 1, title: 'Safe', release_date: '2018-01-01', media_type: 'movie' }]).match).toBeNull()
  })
  it('prefers the same year, and leaves a real tie to a person', () => {
    expect(autoMatch('Bodies', 2023, 'tv', [r(1, 'Bodies', '2022'), r(2, 'Bodies', '2023')]).match?.id).toBe(2)
    const tie = autoMatch('Glitch', 2015, 'tv', [r(1, 'Glitch', '2015'), r(2, 'Glitch', '2015')])
    expect(tie.match).toBeNull()
    expect(tie.candidates).toHaveLength(2)
  })
})

// INVARIANT [WATCH-03]
describe('rankRecommendations', () => {
  const item = (id: number, vote = 7): TmdbItem => ({ id, name: `T${id}`, vote_average: vote })
  const seeds = [
    { title: 'Ripley', verdict: 'love' as const, kind: 'tv' as const, recs: [item(1, 6), item(2, 9), item(3)] },
    { title: 'Lupin', verdict: 'like' as const, kind: 'tv' as const, recs: [item(1, 6), item(4, 8), item(5)] },
    { title: 'Bad Show', verdict: 'no' as const, kind: 'tv' as const, recs: [item(5), item(9)] },
  ]
  it('ranks titles recommended by several seeds first, then by rating', () => {
    const out = rankRecommendations(seeds, new Set())
    expect(out.map((r) => r.item.id)).toEqual([1, 2, 3, 4])
  })
  it('says why each one appears', () => {
    const out = rankRecommendations(seeds, new Set())
    expect(out[0].reason).toBe('Because you loved: Ripley and 1 more')
    expect(out.find((r) => r.item.id === 4)!.reason).toBe('Because you liked: Lupin')
  })
  it('never offers library, dismissed or disliked-adjacent titles', () => {
    const out = rankRecommendations(seeds, new Set(['tv:2', 'tv:3']))
    expect(out.map((r) => r.item.id)).toEqual([1, 4])
    expect(out.some((r) => r.item.id === 5)).toBe(false)
  })
  it('keeps films and series with the same id apart', () => {
    const out = rankRecommendations([{ title: 'A Film', verdict: 'love', kind: 'movie', recs: [item(2)] }], new Set(['tv:2']))
    expect(out).toHaveLength(1)
  })
})

describe('abandoned', () => {
  it('takes a started series out of in progress, but never hides watched', () => {
    expect(progressOf(title({ seasons: [3], abandoned: true }), seen([1, 1])).status).toBe('abandoned')
    expect(progressOf(title({ seasons: [1], abandoned: true }), seen([1, 1])).status).toBe('watched')
    expect(progressOf(title({ kind: 'movie', abandoned: true }), undefined).status).toBe('abandoned')
  })
})

describe('original titles', () => {
  it('adds the original in brackets for a foreign title', () => {
    const item: TmdbItem = { id: 1, title: 'Money Heist', original_title: 'La casa de papel', original_language: 'es' }
    expect(foreignOriginal(item)).toBe('La casa de papel')
    expect(tmdbDisplayTitle(item)).toBe('Money Heist (La casa de papel)')
  })
  it('leaves English-language titles alone', () => {
    expect(foreignOriginal({ id: 2, name: 'Ripley', original_name: 'RIPLEY', original_language: 'en' })).toBeNull()
  })
  it('skips the brackets when the foreign title is used unchanged', () => {
    const item: TmdbItem = { id: 3, name: 'Lupin', original_name: 'Lupin', original_language: 'fr' }
    expect(foreignOriginal(item)).toBeNull()
    expect(tmdbDisplayTitle(item)).toBe('Lupin')
  })
  it('formats a library title from its stored original', () => {
    expect(displayTitle(title({ title: 'Elite', originalTitle: 'Élite' }))).toBe('Elite (Élite)')
    expect(displayTitle(title({ title: 'Maid' }))).toBe('Maid')
  })
})
