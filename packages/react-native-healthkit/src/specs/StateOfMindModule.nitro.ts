import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'
import type {
  StateOfMindAssociation,
  StateOfMindKind,
  StateOfMindLabel,
} from '../types/StateOfMind'
import type {
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
  StateOfMindSample,
  StateOfMindSamplesWithAnchorResponse,
} from '../wire/types'

export * from '#nitro/StateOfMindModule'

@iOS({ language: 'swift', implementation: { className: 'StateOfMindModule' } })
export declare class StateOfMindModule extends HybridObject {
  constructor()

  queryStateOfMindSamples(
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly StateOfMindSample[]>

  queryStateOfMindSamplesWithAnchor(
    options: QueryOptionsWithAnchor,
  ): Promise<StateOfMindSamplesWithAnchorResponse>

  saveStateOfMindSample(
    date: number,
    kind: StateOfMindKind,
    valence: number,
    labels: readonly StateOfMindLabel[],
    associations: readonly StateOfMindAssociation[],
    metadata: AnyJSON,
  ): Promise<StateOfMindSample | undefined>
}
