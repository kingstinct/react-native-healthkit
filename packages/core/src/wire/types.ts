import type { AnyJSON } from 'nitro-core'
import type * as Public from '../types'

// Every wire type is derived from its public type with `Without`, replacing only
// what cannot cross Nitro. A field added to a public type is therefore on the
// wire automatically, and nitrogen rejects it if it is a `Date`. The names are
// the public ones because nitrogen names the Swift structs after them.

/**
 * `Omit`, but keeps the order of the fields. `Omit` orders them by when the
 * compiler first saw each name, so unrelated edits would reorder the parameters
 * of the generated Swift initializers.
 */
export type Without<T, TKeys extends keyof T> = {
  [K in keyof T as K extends TKeys ? never : K]: T[K]
}

/** Milliseconds since the Unix epoch, i.e. `Date.prototype.getTime()`. */
export type EpochMilliseconds = number

/**
 * `null` when there is no metadata. It can't be an optional `metadata?`:
 * nitrogen then flattens the `AnyJSON` union and rejects it.
 */
export type { AnyJSON }

export interface DateFilter
  extends Without<Public.DateFilter, 'startDate' | 'endDate'> {
  readonly startDate?: EpochMilliseconds
  readonly endDate?: EpochMilliseconds
}

export interface PredicateWithMetadataKey
  extends Without<Public.PredicateWithMetadataKey, 'value'> {
  readonly value?: string | number | boolean
  /**
   * A `Date` value. Separate from `value`, because HealthKit compares dates
   * and numbers differently and both are a `number` here.
   */
  readonly dateValue?: EpochMilliseconds
}

export interface DeletedSample
  extends Without<Public.DeletedSample, 'metadata'> {
  readonly metadata: AnyJSON
}

export interface BaseSample
  extends Without<Public.BaseSample, 'startDate' | 'endDate' | 'metadata'> {
  readonly startDate: EpochMilliseconds
  readonly endDate: EpochMilliseconds
  readonly metadata: AnyJSON
}
