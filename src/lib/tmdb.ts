import { supabase } from './supabase'
import { LANGUAGE, REGION, type Kind, type TmdbDetails, type TmdbList, type TmdbProvider, type TmdbSeason } from './watch'

// Every TMDB request goes through the `tmdb` edge function, which holds the
// key and the cache (INVARIANT [WATCH-01]). The browser never calls TMDB's API
// itself; only poster images come straight from TMDB's CDN.

export type TmdbErrorCode = 'TMDB_KEY_MISSING' | 'TMDB_KEY_REJECTED' | 'NOT_FOUND' | 'UNAVAILABLE'

export class TmdbError extends Error {
  code: TmdbErrorCode
  constructor(code: TmdbErrorCode) {
    super(code)
    this.code = code
  }
}

type Params = Record<string, string | number | boolean | undefined>

// Identical requests made in the same visit share one call.
const memo = new Map<string, Promise<unknown>>()

async function call<T>(path: string, params: Params = {}): Promise<T> {
  const clean: Record<string, string> = {}
  for (const k of Object.keys(params).sort()) if (params[k] !== undefined && params[k] !== '') clean[k] = String(params[k])
  const key = path + '?' + new URLSearchParams(clean).toString()
  const hit = memo.get(key)
  if (hit) return hit as Promise<T>

  const p = (async () => {
    const { data, error } = await supabase.functions.invoke('tmdb', { body: { path, params: clean } })
    if (error) {
      let code: string | undefined
      try {
        const res = (error as { context?: Response }).context
        code = res ? ((await res.clone().json()) as { error?: string }).error : undefined
      } catch {
        /* no readable body */
      }
      if (code === 'TMDB_KEY_MISSING' || code === 'TMDB_KEY_REJECTED' || code === 'NOT_FOUND') throw new TmdbError(code)
      throw new TmdbError('UNAVAILABLE')
    }
    return data as T
  })()
  memo.set(key, p)
  // A failure is not remembered, so the next attempt asks again.
  p.catch(() => memo.delete(key))
  return p
}

export function tmdbErrorText(e: unknown): string {
  const code = e instanceof TmdbError ? e.code : 'UNAVAILABLE'
  if (code === 'TMDB_KEY_MISSING') return 'A TMDB-kulcs még nincs beállítva.'
  if (code === 'TMDB_KEY_REJECTED') return 'A TMDB elutasította a kulcsot.'
  if (code === 'NOT_FOUND') return 'Ezt a címet a TMDB nem ismeri.'
  return 'A TMDB most nem érhető el.'
}

export const tmdb = {
  search: (query: string) => call<TmdbList>('/search/multi', { query, language: LANGUAGE }),
  searchKind: (kind: Kind, query: string, year?: number | null) =>
    call<TmdbList>(`/search/${kind}`, {
      query,
      language: LANGUAGE,
      ...(year ? (kind === 'movie' ? { year } : { first_air_date_year: year }) : {}),
    }),
  details: (kind: Kind, id: number) =>
    call<TmdbDetails>(`/${kind}/${id}`, { language: LANGUAGE, append_to_response: 'videos,watch/providers,external_ids' }),
  season: (id: number, n: number) => call<TmdbSeason>(`/tv/${id}/season/${n}`, { language: LANGUAGE }),
  recommendations: (kind: Kind, id: number) => call<TmdbList>(`/${kind}/${id}/recommendations`, { language: LANGUAGE }),
  trending: () => call<TmdbList>('/trending/all/week', { language: LANGUAGE }),
  nowPlaying: () => call<TmdbList>('/movie/now_playing', { language: LANGUAGE, region: REGION }),
  upcoming: () => call<TmdbList>('/movie/upcoming', { language: LANGUAGE, region: REGION }),
  onTheAir: () => call<TmdbList>('/tv/on_the_air', { language: LANGUAGE }),
  discover: (kind: Kind, params: Params) => call<TmdbList>(`/discover/${kind}`, { language: LANGUAGE, ...params }),
  providers: (kind: Kind) =>
    call<{ results?: TmdbProvider[] }>(`/watch/providers/${kind}`, { language: LANGUAGE, watch_region: REGION }),
}
