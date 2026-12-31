// The app's modules, in the order the home grid, drawer and sidebar show them.
// Everything that decides "which module am I in" or "where does back go" reads
// this list, so a new module is one entry here plus its routes in App.tsx.

import type { HelpEntry } from './help/types'

export type ModuleId = 'budget' | 'weekend' | 'flights' | 'watch' | 'moving'

export interface ModuleView {
  to: string
  label: string
  end?: boolean
}

export interface ModuleDef {
  id: ModuleId
  title: string
  path: string
  // Path prefixes that belong to this module.
  prefixes: string[]
  // Views inside the module, shown as tabs and in the navigation.
  views?: ModuleView[]
  // The module's long-form guide, fetched with the module's help chunk only
  // when someone opens it.
  guide?: () => Promise<HelpEntry>
}

export const MODULES: ModuleDef[] = [
  {
    id: 'budget',
    title: 'Költségvetés',
    path: '/koltsegvetes',
    prefixes: ['/koltsegvetes'],
    views: [
      { to: '/koltsegvetes', label: 'Hónap', end: true },
      { to: '/koltsegvetes/nyugtak', label: 'Nyugták' },
      { to: '/koltsegvetes/sorok', label: 'Sorok' },
    ],
    guide: () => import('./help/budget').then((m) => m.budgetHelp.guide),
  },
  {
    id: 'weekend',
    title: 'Hétvége',
    path: '/hetvege',
    prefixes: ['/hetvege'],
    guide: () => import('./help/weekend').then((m) => m.weekendHelp.guide),
  },
  {
    id: 'flights',
    title: 'Repjegy',
    path: '/repjegy',
    prefixes: ['/repjegy'],
    guide: () => import('./help/flights').then((m) => m.flightsHelp.guide),
  },
  {
    id: 'watch',
    title: 'Néznivaló',
    path: '/neznivalo',
    prefixes: ['/neznivalo'],
    views: [
      { to: '/neznivalo', label: 'Könyvtár', end: true },
      { to: '/neznivalo/kereses', label: 'Keresés' },
      { to: '/neznivalo/uj', label: 'Új' },
      { to: '/neznivalo/nekunk', label: 'Nekünk' },
    ],
    guide: () => import('./help/watch').then((m) => m.watchHelp.guide),
  },
  {
    id: 'moving',
    title: 'Költözés',
    path: '/koltozes',
    prefixes: ['/koltozes', '/leltar', '/dobozok'],
    views: [
      { to: '/koltozes', label: 'Áttekintés', end: true },
      { to: '/leltar', label: 'Leltár' },
      { to: '/dobozok', label: 'Dobozok' },
    ],
    guide: () => import('./help/moving').then((m) => m.movingHelp.guide),
  },
]

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + '/')
}

export function moduleFor(pathname: string): ModuleDef | null {
  return MODULES.find((m) => m.prefixes.some((p) => under(pathname, p))) ?? null
}

// Detail screens and where their back arrow leads. A module's own views are
// not sub-screens: from those, the app name returns home.
const DETAIL_PARENTS = ['/leltar', '/dobozok', '/koltsegvetes/nyugtak']

// Sub-screens that sit beside a module's views rather than under one of them.
// `history` marks screens reached from several lists (a title opened from the
// library, a search or the recommendations): their back arrow returns to
// wherever the person came from, and only falls back to `parent`.
const SUB_SCREENS: { prefix: string; parent: string; history?: boolean }[] = [
  { prefix: '/neznivalo/cim', parent: '/neznivalo', history: true },
  { prefix: '/neznivalo/tmdb', parent: '/neznivalo', history: true },
  { prefix: '/neznivalo/egyeztetes', parent: '/neznivalo' },
  { prefix: '/neznivalo/nevjegy', parent: '/neznivalo' },
]

function subScreen(pathname: string) {
  return SUB_SCREENS.find((s) => pathname === s.prefix || pathname.startsWith(s.prefix + '/')) ?? null
}

export function parentOf(pathname: string): string | null {
  const sub = subScreen(pathname)
  if (sub) return sub.parent
  for (const parent of DETAIL_PARENTS) {
    if (pathname.startsWith(parent + '/') && pathname.length > parent.length + 1) return parent
  }
  return null
}

export function backThroughHistory(pathname: string): boolean {
  return subScreen(pathname)?.history === true
}
