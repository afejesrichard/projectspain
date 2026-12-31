import type { ModuleId } from '../modules'
import { IconPackage, IconPlane, IconSun, IconWallet } from './icons'
import { CinemaMark } from '../screens/watch/Brand'

export function ModuleIcon({ id, size = 16 }: { id: ModuleId; size?: number }) {
  if (id === 'budget') return <IconWallet size={size} />
  if (id === 'weekend') return <IconSun size={size} />
  if (id === 'flights') return <IconPlane size={size} />
  if (id === 'watch') return <CinemaMark size={size + 4} style={{ margin: -2 }} />
  return <IconPackage size={size} />
}
