// Design tokens for Manifest — a shipping-desk palette, dark throughout.
// The four disposition colours are the only accents in the hub; Cinema Space
// carries one brand colour of its own, used for its mark and wordmark.

export const color = {
  // Dark theme. The names keep their roles from the light design: `ink` is the
  // primary text colour, `paper` the base background.
  ink: '#E8ECF2', // primary text; also the fill of primary buttons
  paper: '#0D131B', // base background; also the text on filled buttons and tags
  line: '#2A3544', // hairlines, dividers, table rules

  // The disposition four — tag colours and category accents, lifted so they
  // read on a dark surface and carry dark text when used as a fill.
  keep: '#5AA6CB', // steel blue: staying with us
  sell: '#5CB683', // money green
  give: '#E0A64B', // amber: warm, generous
  throw: '#D08878', // muted brick-red, deliberately un-alarming

  // Cinema Space brand violet: its mark and wordmark only.
  cinema: '#A99BFF',

  // The navigation shell: one step darker than the page.
  shell: '#080C12',
  shellText: '#E8ECF2',
  shellPanel: '#141C27',
  shellHover: '#1B2533',
  shellBorder: '#1C2633',
  shellBorderSoft: '#2C3848',
  shellMuted: '#8f9bab',
  shellMutedSoft: '#a9b4c2',

  // Supporting neutrals derived from ink/paper (not new accents).
  mutedInk: '#B6BFCB',
  softInk: '#8D98A7',
  faintInk: '#5E6A7A',
  cardWhite: '#151D28', // raised surface: cards, inputs, popovers
  hairlineSoft: '#212B38',
  trackFill: '#1A232F',
  photoBg: '#19212C',
  // Scrims and marks drawn over the page or a photo.
  scrim: 'rgba(0,0,0,0.6)',
  hatch: 'rgba(255,255,255,0.045)',
  shadow: 'rgba(0,0,0,0.5)',
} as const

export const font = {
  display: "'Space Grotesk', system-ui, sans-serif",
  body: "'Inter', system-ui, sans-serif",
  mono: "'Space Mono', ui-monospace, monospace",
} as const

// Disposition metadata: word (mono caps), colour, label, foreground on solid fill.
export type Disposition = 'keep' | 'sell' | 'give' | 'throw'

export const DISPOSITIONS: Record<
  Disposition,
  { word: string; color: string; fg: string; label: string; short: string }
> = {
  keep: { word: 'VISSZÜK', color: color.keep, fg: color.paper, label: 'Visszük', short: 'Visszük' },
  sell: { word: 'ELADÓ', color: color.sell, fg: color.paper, label: 'Eladó', short: 'Eladó' },
  give: { word: 'INGYEN ELVIHETŐ', color: color.give, fg: color.paper, label: 'Ingyen elvihető', short: 'Ingyen' },
  throw: { word: 'KIDOB', color: color.throw, fg: color.paper, label: 'Kidob', short: 'Kidob' },
}

export const DISPOSITION_ORDER: Disposition[] = ['keep', 'sell', 'give', 'throw']

export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export function fmtHUF(n: number | null | undefined): string | null {
  if (n == null) return null
  return Number(n).toLocaleString('hu-HU').replace(/ /g, ' ') + ' Ft'
}
