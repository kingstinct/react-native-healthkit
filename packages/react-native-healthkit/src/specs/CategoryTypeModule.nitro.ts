import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'

import type { CategoryValueForIdentifier } from '../types/CategoryType'
import type {
  CategoryTypeIdentifier,
  CategoryTypeIdentifierWriteable,
} from '../types/CategoryTypeIdentifier'
import type {
  CategorySample,
  CategorySamplesWithAnchorResponse,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from '../wire/types'

export * from '#nitro/CategoryTypeModule'

@iOS({ language: 'swift', implementation: { className: 'CategoryTypeModule' } })
export declare class CategoryTypeModule extends HybridObject {
  constructor()

  saveCategorySample(
    identifier: CategoryTypeIdentifierWriteable,
    value: CategoryValueForIdentifier,
    startDate: number,
    endDate: number,
    metadata: AnyJSON,
  ): Promise<CategorySample | undefined>

  queryCategorySamples(
    identifier: CategoryTypeIdentifier,
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly CategorySample[]>

  queryCategorySamplesWithAnchor(
    identifier: CategoryTypeIdentifier,
    options: QueryOptionsWithAnchor,
  ): Promise<CategorySamplesWithAnchorResponse>
}
