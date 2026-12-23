import { getDefaultStore } from 'jotai'
import { AppState } from 'react-native'
import { atomWithFile } from '@/utils/atomWithFile'

type SubscriptionEvent = {
  timestamp: number
  description?: string
  appState: AppState['currentState'] | 'cold-start'
}

const defaultStore = getDefaultStore()

export const appStateEvents = atomWithFile<SubscriptionEvent[]>(
  'appStateEvents',
  [],
)

//let subscriptionIds: string[] = []
const init = async () => {
  AppState.addEventListener('change', (nextAppState) => {
    if (nextAppState === 'active') {
      defaultStore.set(appStateEvents, (prevEvents) =>
        prevEvents.map((e) =>
          e.appState === 'background' ? { ...e, appState: 'active' } : e,
        ),
      )
    }
  })

  defaultStore.set(appStateEvents, (prevEvents) => [
    {
      timestamp: Date.now(),
      appState: AppState.currentState,
    },
    {
      timestamp: Date.now(),
      appState: 'cold-start',
    },
    ...prevEvents,
  ])
}
void init()
