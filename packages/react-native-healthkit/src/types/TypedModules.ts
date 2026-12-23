import type {
  CategorySamplesWithAnchorResponseTyped,
  CategorySampleTyped,
  CategoryValueForIdentifier,
  MetadataForCategoryIdentifier,
} from './CategoryType'
import type {
  CategoryTypeIdentifier,
  CategoryTypeIdentifierWriteable,
} from './CategoryTypeIdentifier'
import type {
  MetadataForQuantityIdentifier,
  QuantitySampleTyped,
} from './QuantitySample'
import type {
  AggregationStyle,
  IntervalComponents,
  QuantitySamplesWithAnchorResponseTyped,
  QueryStatisticsResponse,
  QueryStatisticsResponseFromSingleSource,
  StatisticsOptions,
  StatisticsQueryOptions,
  UnitForIdentifier,
} from './QuantityType'
import type {
  QuantityTypeIdentifier,
  QuantityTypeIdentifierWriteable,
} from './QuantityTypeIdentifier'
import type {
  QueryOptionsWithAnchor,
  QueryOptionsWithAnchorAndUnit,
  QueryOptionsWithSortOrder,
  QueryOptionsWithSortOrderAndUnit,
} from './QueryOptions'

// Narrower signatures for native modules, by identifier. modules.ts verifies
// that they match the modules they describe.

export interface CategoryTypeModuleTyped {
  saveCategorySample<T extends CategoryTypeIdentifierWriteable>(
    identifier: T,
    value: CategoryValueForIdentifier<T>,
    startDate: Date,
    endDate: Date,
    metadata?: MetadataForCategoryIdentifier<T>,
  ): Promise<CategorySampleTyped<T> | undefined>

  queryCategorySamples<T extends CategoryTypeIdentifier>(
    identifier: T,
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly CategorySampleTyped<T>[]>

  queryCategorySamplesWithAnchor<T extends CategoryTypeIdentifier>(
    identifier: T,
    options: QueryOptionsWithAnchor,
  ): Promise<CategorySamplesWithAnchorResponseTyped<T>>
}

export interface QuantityTypeModuleTyped {
  isQuantityCompatibleWithUnit<T extends QuantityTypeIdentifier>(
    identifier: T,
    unit: UnitForIdentifier<T>,
  ): boolean

  aggregationStyle(identifier: QuantityTypeIdentifier): AggregationStyle

  saveQuantitySample<T extends QuantityTypeIdentifierWriteable>(
    identifier: T,
    unit: UnitForIdentifier<T>,
    value: number,
    start: Date,
    end: Date,
    metadata?: MetadataForQuantityIdentifier<T>,
  ): Promise<QuantitySampleTyped<T> | undefined>

  queryQuantitySamples<T extends QuantityTypeIdentifier>(
    identifier: T,
    options: QueryOptionsWithSortOrderAndUnit<UnitForIdentifier<T>>,
  ): Promise<readonly QuantitySampleTyped<T>[]>

  queryStatisticsForQuantity<T extends QuantityTypeIdentifier>(
    identifier: T,
    statistics: readonly StatisticsOptions[],
    options?: StatisticsQueryOptions<UnitForIdentifier<T>>,
  ): Promise<QueryStatisticsResponse>

  queryStatisticsCollectionForQuantity<T extends QuantityTypeIdentifier>(
    identifier: T,
    statistics: readonly StatisticsOptions[],
    anchorDate: Date,
    intervalComponents: IntervalComponents,
    options?: StatisticsQueryOptions<UnitForIdentifier<T>>,
  ): Promise<readonly QueryStatisticsResponse[]>

  queryStatisticsForQuantitySeparateBySource<T extends QuantityTypeIdentifier>(
    identifier: T,
    statistics: readonly StatisticsOptions[],
    options?: StatisticsQueryOptions<UnitForIdentifier<T>>,
  ): Promise<QueryStatisticsResponseFromSingleSource[]>

  queryStatisticsCollectionForQuantitySeparateBySource<
    T extends QuantityTypeIdentifier,
  >(
    identifier: T,
    statistics: readonly StatisticsOptions[],
    anchorDate: Date,
    intervalComponents: IntervalComponents,
    options?: StatisticsQueryOptions<UnitForIdentifier<T>>,
  ): Promise<readonly QueryStatisticsResponseFromSingleSource[]>

  queryQuantitySamplesWithAnchor<T extends QuantityTypeIdentifier>(
    identifier: T,
    options: QueryOptionsWithAnchorAndUnit<UnitForIdentifier<T>>,
  ): Promise<QuantitySamplesWithAnchorResponseTyped<T>>
}
