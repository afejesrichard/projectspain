// The only way the app talks to TMDB. Holds the API key (the TMDB_API_KEY
// function secret), reads and fills watch_tmdb_cache, and returns the
// response. The browser never sees the key and never calls TMDB directly;
// poster images load straight from TMDB's image CDN.
//
// INVARIANT [WATCH-01] — signed-in callers only, and only the endpoints listed
// in ROUTES. Anything else is refused before a request leaves this function.
//
// Body: { path: "/tv/1399", params?: { append_to_response: "videos" }, fresh?: true }

import { createClient } from 'jsr:@supabase/supabase-js@2'

const HOUR = 3600
const DAY = 24 * HOUR

// Allowed TMDB v3 endpoints and how long a response stays fresh (seconds).
const ROUTES: { re: RegExp; ttl: number }[] = [
  { re: /^\/search\/(multi|movie|tv)$/, ttl: 6 * HOUR },
  { re: /^\/(movie|tv)\/\d+$/, ttl: DAY },
  { re: /^\/tv\/\d+\/season\/\d+$/, ttl: DAY },
  { re: /^\/(movie|tv)\/\d+\/recommendations$/, ttl: 7 * DAY },
  { re: /^\/movie\/(now_playing|upcoming)$/, ttl: 6 * HOUR },
  { re: /^\/tv\/on_the_air$/, ttl: 6 * HOUR },
  { re: /^\/discover\/(movie|tv)$/, ttl: 6 * HOUR },
  { re: /^\/trending\/(all|movie|tv)\/week$/, ttl: 6 * HOUR },
  { re: /^\/watch\/providers\/(movie|tv)$/, ttl: 7 * DAY },
  { re: /^\/configuration$/, ttl: 7 * DAY },
]

// Query parameters a caller may set. The key and anything unknown are dropped.
const PARAMS = new Set([
  'query', 'page', 'year', 'first_air_date_year', 'primary_release_year', 'include_adult',
  'append_to_response', 'language', 'region', 'watch_region', 'with_watch_providers',
  'with_watch_monetization_types', 'sort_by', 'first_air_date.gte', 'first_air_date.lte',
  'primary_release_date.gte', 'primary_release_date.lte', 'air_date.gte', 'air_date.lte',
  'vote_count.gte', 'with_release_type', 'with_original_language',
])

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'METHOD' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // Signed-in people only: the token must belong to a real user.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json({ error: 'AUTH' }, 401)
  const { data: who, error: authError } = await admin.auth.getUser(token)
  if (authError || !who?.user) return json({ error: 'AUTH' }, 401)

  let body: { path?: unknown; params?: unknown; fresh?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'BAD_BODY' }, 400)
  }
  const path = typeof body.path === 'string' ? body.path : ''
  const route = ROUTES.find((r) => r.re.test(path))
  if (!route) return json({ error: 'PATH_NOT_ALLOWED' }, 400)

  const params = new URLSearchParams()
  const given = body.params && typeof body.params === 'object' ? (body.params as Record<string, unknown>) : {}
  for (const k of Object.keys(given).sort()) {
    const v = given[k]
    if (!PARAMS.has(k) || v == null) continue
    params.set(k, String(v).slice(0, 300))
  }
  if (!params.has('language')) params.set('language', 'en-US')
  params.set('include_adult', 'false')
  params.sort()

  const key = `${path}?${params.toString()}`

  const { data: hit } = await admin.from('watch_tmdb_cache').select('payload, fetched_at').eq('key', key).maybeSingle()
  const age = hit ? (Date.now() - Date.parse(hit.fetched_at)) / 1000 : Infinity
  if (hit && age < route.ttl && body.fresh !== true) return json(hit.payload)

  const apiKey = Deno.env.get('TMDB_API_KEY')
  if (!apiKey) {
    // No key yet: serve whatever is cached, else say so plainly.
    return hit ? json(hit.payload) : json({ error: 'TMDB_KEY_MISSING' }, 503)
  }

  // Either kind of TMDB credential works: a v4 read token goes in the header,
  // a v3 key in the query string. Neither is ever part of the cache key.
  const headers: Record<string, string> = { Accept: 'application/json' }
  const upstream = new URLSearchParams(params)
  if (apiKey.startsWith('eyJ')) headers.Authorization = `Bearer ${apiKey}`
  else upstream.set('api_key', apiKey)

  let res: Response
  try {
    res = await fetch(`https://api.themoviedb.org/3${path}?${upstream.toString()}`, { headers, signal: AbortSignal.timeout(8000) })
  } catch {
    // TMDB unreachable: a stale answer beats none.
    return hit ? json(hit.payload) : json({ error: 'TMDB_UNREACHABLE' }, 502)
  }
  if (!res.ok) {
    if (hit) return json(hit.payload)
    return json({ error: res.status === 404 ? 'NOT_FOUND' : res.status === 401 ? 'TMDB_KEY_REJECTED' : 'TMDB_ERROR', status: res.status }, res.status === 404 ? 404 : 502)
  }

  const payload = await res.json()
  await admin.from('watch_tmdb_cache').upsert({ key, payload, fetched_at: new Date().toISOString() })
  return json(payload)
})
