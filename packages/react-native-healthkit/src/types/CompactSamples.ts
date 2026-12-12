import type { Device } from '@react-native-healthkit/core'
import type { AnyMap } from 'react-native-nitro-modules'
import type { CategoryTypeIdentifier } from './CategoryTypeIdentifier'
import type { UnitForIdentifier } from './QuantityType'
import type { QuantityTypeIdentifier } from './QuantityTypeIdentifier'
import type {
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from './QueryOptions'
import type { DeletedSample } from './Shared'
import type { Source } from './Source'

export interface CompactFields {
  readonly source?: boolean
  readonly device?: boolean
  readonly metadata?: boolean
}

export interface CompactSample {
  readonly uuid: string
  readonly startDate: Date
  readonly endDate: Date
  /** Quantity in the requested unit, or the numeric HealthKit category value. */
  readonly value: number
  readonly source?: Source
  readonly device?: Device
  readonly metadata?: AnyMap
}

export interface CompactPage {
  readonly samples: readonly CompactSample[]
  readonly deletedSamples: readonly DeletedSample[]
  readonly newAnchor: string
}

export type CompactIdentifier = QuantityTypeIdentifier | CategoryTypeIdentifier

// Require explicit units so the result doesn't repeat a unit on every row.
type Options<T extends CompactIdentifier> = {
  readonly fields?: CompactFields
} & (T extends QuantityTypeIdentifier
  ? { readonly unit: UnitForIdentifier<T> }
  : { readonly unit?: never })

export type CompactQuery = <T extends CompactIdentifier>(
  identifier: T,
  options: QueryOptionsWithSortOrder & Options<NoInfer<T>>,
) => Promise<readonly CompactSample[]>

export type CompactAnchorQuery = <T extends CompactIdentifier>(
  identifier: T,
  options: QueryOptionsWithAnchor & Options<NoInfer<T>>,
) => Promise<CompactPage>
