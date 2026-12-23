import type { AnyMetadata } from '@react-native-healthkit/core'
import type { HybridObject } from 'react-native-nitro-modules'
import type {
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from '../types'
import type {
  CorrelationSample,
  CorrelationTypeIdentifier,
  QueryCorrelationSamplesWithAnchorResponse,
  SampleForSaving,
} from '../types/CorrelationType'

export interface CorrelationTypeModule extends HybridObject<{ ios: 'swift' }> {
  saveCorrelationSample(
    typeIdentifier: CorrelationTypeIdentifier,
    samples: SampleForSaving[],
    start: Date,
    end: Date,
    metadata?: AnyMetadata,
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
