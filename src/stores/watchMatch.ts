import { create } from 'zustand'
import { useWatch } from './watch'
import { tmdb, tmdbErrorText } from '../lib/tmdb'
import { autoMatch } from '../lib/watch'

// The automatic TMDB matching run (INVARIANT [WATCH-02]): every title still
// pending is looked up once; an exact hit is linked, anything else is left for
// the review screen. One run at a time per device. The Library starts it by
// itself, so posters arrive without anyone visiting the review screen.

interface MatchRun {
  run: { done: number; total: number } | null
  error: string | null
}

export const useMatchRun = create<MatchRun>(() => ({ run: null, error: null }))

let stopped = false

export function stopAutoMatch() {
  stopped = true
}

export async function runAutoMatch(): Promise<void> {
  if (useMatchRun.getState().run) return
  const { titles, setMatch } = useWatch.getState()
  const queue = titles.filter((t) => !t.removedAt && t.matchState === 'pending')
  if (!queue.length) return
  stopped = false
  let done = 0
  useMatchRun.setState({ run: { done: 0, total: queue.length }, error: null })
  const worker = async () => {
    for (;;) {
      const t = queue.shift()
      if (!t || stopped) return
      try {
        const r = await tmdb.searchKind(t.kind, t.title)
        const { match } = autoMatch(t.title, t.year, t.kind, r.results ?? [])
        // A refused write means that TMDB entry is already in the library
        // under another title: a person has to look at it.
        const ok = match ? await setMatch(t.id, t.kind, match) : false
        if (!ok) await setMatch(t.id, t.kind, null, 'review')
      } catch (e) {
        stopped = true
        useMatchRun.setState({ error: tmdbErrorText(e) })
        return
      }
      done++
      useMatchRun.setState({ run: { done, total: done + queue.length } })
    }
  }
  await Promise.all([worker(), worker(), worker()])
  useMatchRun.setState({ run: null })
}
