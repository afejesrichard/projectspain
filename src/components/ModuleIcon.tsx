import type { ModuleId } from '../modules'
import { IconPackage, IconPlane, IconScreen, IconSun, IconWallet } from './icons'

export function ModuleIcon({ id, size = 16 }: { id: ModuleId; size?: number }) {
  if (id === 'budget') return <IconWallet size={size} />
  if (id === 'weekend') return <IconSun size={size} />
  if (id === 'flights') return <IconPlane size={size} />
  if (id === 'watch') return <IconScreen size={size} />
  return <IconPackage size={size} />
}
