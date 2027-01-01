// The last figures each module saw, kept on this device so the home tiles can
// paint without asking the database anything (INVARIANT [LOAD-01]). Purely a
// convenience: an empty or blocked storage just means the tile shows its
// fallback text.

export type TileKey = 'moving' | 'receipts' | 'budget' | 'weekend' | 'weather' | 'flights' | 'flightsScan' | 'watch'

export interface TileFigures {
  moving: { items: number; boxes: number }
  receipts: { month: string; count: number }
  budget: { month: string; spentCents: number; budgetCents: number; verdict: 'good' | 'warn' | 'bad' }
  weekend: { from: string; to: string; count: number; alert: 'ok' | 'warn'; stale: boolean }
  // the daily outlook: its state and the last day it covers
  weather: { status: 'ok' | 'warn'; lastDay: string }
  // deals as the Flights module last worked them out, and the scan they saw
  flights: { deals: number; trips: number; at: string; lastScan: string | null }
  // the latest scan, from home_summary
  flightsScan: { trips: number; lastScan: string | null }
  // the library's size and how much of it is seen
  watch: { titles: number; watched: number; inProgress: number }
}

const PREFIX = 'ps-tile:'

export function readTile<K extends TileKey>(key: K): TileFigures[K] | null {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as TileFigures[K]) : null
  } catch {
    return null
  }
}

export function writeTile<K extends TileKey>(key: K, value: TileFigures[K]): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage unavailable: the tile falls back to its label */
  }
}

export function clearTiles(): void {
  try {
    for (const k of ['moving', 'receipts', 'budget', 'weekend', 'weather', 'flights', 'flightsScan', 'watch'] satisfies TileKey[]) localStorage.removeItem(PREFIX + k)
  } catch {
    /* ignore */
  }
}
