import { ModuleLayout } from '../../components/ModuleLayout'
import { watchLifecycle } from '../../stores/watch'

export function WatchModule() {
  return <ModuleLayout id="watch" lifecycle={watchLifecycle} />
}
