import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'
import type {
  AggregationStyle,
  IntervalComponents,
  StatisticsOptions,
} from '../types/QuantityType'
import type {
  QuantityTypeIdentifier,
  QuantityTypeIdentifierWriteable,
} from '../types/QuantityTypeIdentifier'
import type {
  QuantitySample,
  QuantitySamplesWithAnchorResponse,
  QueryOptionsWithAnchorAndStringUnit,
  QueryOptionsWithSortOrderAndStringUnit,
  QueryStatisticsResponse,
  QueryStatisticsResponseFromSingleSource,
  StatisticsQueryOptionsWithStringUnit,
} from '../wire/types'

export * from '#nitro/QuantityTypeModule'

@iOS({ language: 'swift', implementation: { className: 'QuantityTypeModule' } })
export declare class QuantityTypeModule extends HybridObject {
  constructor()

  isQuantityCompatibleWithUnit(
    identifier: QuantityTypeIdentifier,
    unit: string,
  ): boolean

  aggregationStyle(identifier: QuantityTypeIdentifier): AggregationStyle

  saveQuantitySample(
    identifier: QuantityTypeIdentifierWriteable,
    unit: string,
    value: number,
    start: number,
    end: number,
    metadata: AnyJSON,
  ): Promise<QuantitySample | undefined>

  queryQuantitySamples(
    identifier: QuantityTypeIdentifier,
    options: QueryOptionsWithSortOrderAndStringUnit,
  ): Promise<readonly QuantitySample[]>

  queryStatisticsForQuantity(
    identifier: QuantityTypeIdentifier,
    statistics: readonly StatisticsOptions[],
    options?: StatisticsQueryOptionsWithStringUnit,
  ): Promise<QueryStatisticsResponse>

  queryStatisticsCollectionForQuantity(
    identifier: QuantityTypeIdentifier,
    statistics: readonly StatisticsOptions[],
    anchorDate: number,
    intervalComponents: IntervalComponents,
    options?: StatisticsQueryOptionsWithStringUnit,
  ): Promise<readonly QueryStatisticsResponse[]>

  queryStatisticsForQuantitySeparateBySource(
    identifier: QuantityTypeIdentifier,
    statistics: readonly StatisticsOptions[],
    options?: StatisticsQueryOptionsWithStringUnit,
  ): Promise<QueryStatisticsResponseFromSingleSource[]>

  queryStatisticsCollectionForQuantitySeparateBySource(
    identifier: QuantityTypeIdentifier,
    statistics: readonly StatisticsOptions[],
    anchorDate: number,
    intervalComponents: IntervalComponents,
    options?: StatisticsQueryOptionsWithStringUnit,
  ): Promise<readonly QueryStatisticsResponseFromSingleSource[]>

  queryQuantitySamplesWithAnchor(
    identifier: QuantityTypeIdentifier,
    options: QueryOptionsWithAnchorAndStringUnit,
  ): Promise<QuantitySamplesWithAnchorResponse>
}
