import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'
import type { CorrelationTypeIdentifier } from '../types/CorrelationType'
import type {
  CorrelationSample,
  QueryCorrelationSamplesWithAnchorResponse,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
  SampleForSaving,
} from '../wire/types'

export * from '#nitro/CorrelationTypeModule'

@iOS({
  language: 'swift',
  implementation: { className: 'CorrelationTypeModule' },
})
export declare class CorrelationTypeModule extends HybridObject {
  constructor()

  saveCorrelationSample(
    typeIdentifier: CorrelationTypeIdentifier,
    samples: SampleForSaving[],
    start: number,
    end: number,
    metadata: AnyJSON,
  ): Promise<CorrelationSample | undefined>

  queryCorrelationSamples(
    typeIdentifier: CorrelationTypeIdentifier,
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly CorrelationSample[]>

  queryCorrelationSamplesWithAnchor(
    typeIdentifier: CorrelationTypeIdentifier,
    options: QueryOptionsWithAnchor,
  ): Promise<QueryCorrelationSamplesWithAnchorResponse>
}
