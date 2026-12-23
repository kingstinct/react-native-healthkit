import type * as Public from '../types'
import type * as Wire from './types'

const errorPrefix = '[react-native-healthkit]'

// MARK: Dates

/**
 * @param name - what the date is, for the error message
 * @throws when `date` is not a valid `Date`. HealthKit has no notion of an
 * invalid date, so letting NaN through would query or save something arbitrary.
 */
export const dateToWire = (
  date: Date,
  name: string,
): Wire.EpochMilliseconds => {
  // Untyped callers can pass anything, e.g. an ISO string
  if (typeof (date as Partial<Date> | null)?.getTime !== 'function') {
    throw new TypeError(`${errorPrefix} ${name} must be a Date`)
  }
  const milliseconds = date.getTime()
  if (Number.isNaN(milliseconds)) {
    throw new RangeError(`${errorPrefix} ${name} is an invalid Date`)
  }
  return milliseconds
}

export const optionalDateToWire = (
  date: Date | undefined,
  name: string,
): Wire.EpochMilliseconds | undefined =>
  date === undefined ? undefined : dateToWire(date, name)

export const dateFromWire = (milliseconds: Wire.EpochMilliseconds): Date =>
  new Date(milliseconds)

export const optionalDateFromWire = (
  milliseconds: Wire.EpochMilliseconds | undefined,
): Date | undefined =>
  milliseconds === undefined ? undefined : new Date(milliseconds)

// MARK: Metadata

/**
 * Checks a metadata value for what JSON can't represent, at any depth. Returns
 * the same value unless it holds a `bigint`, so nothing is copied in general.
 */
const metadataValueToWire = (value: unknown, path: string): unknown => {
  if (typeof value === 'number' || typeof value === 'bigint') {
    const number = Number(value)
    if (!Number.isFinite(number)) {
      throw new RangeError(
        `${errorPrefix} metadata value for "${path}" must be a finite number, got ${number}`,
      )
    }
    return number
  }
  if (typeof value !== 'object' || value === null) {
    return value
  }
  if (typeof (value as Partial<Date>).getTime === 'function') {
    dateToWire(value as Date, `metadata value for "${path}"`)
    return value
  }
  if (Array.isArray(value)) {
    const items = value.map((item, index) =>
      metadataValueToWire(item, `${path}[${index}]`),
    )
    return items.some((item, index) => item !== value[index]) ? items : value
  }
  return metadataObjectToWire(value as Record<string, unknown>, `${path}.`)
}

const metadataObjectToWire = (
  object: Record<string, unknown>,
  pathPrefix: string,
): Record<string, unknown> => {
  let converted: Record<string, unknown> | undefined
  for (const key of Object.keys(object)) {
    const value = object[key]
    const wireValue = metadataValueToWire(value, pathPrefix + key)
    if (wireValue !== value) {
      converted ??= { ...object }
      converted[key] = wireValue
    }
  }
  return converted ?? object
}

/**
 * Metadata crosses as JSON text, which is written and parsed by Nitro. Its
 * contents are the caller's and are never reinterpreted: a string that looks
 * like a date stays a string. A `Date` is written as an ISO string.
 *
 * `bigint` is converted to a number, which is also how it was always read back.
 * NaN, Infinity and an invalid `Date` would silently become `null` and be
 * dropped, so they throw instead.
 */
export const metadataToWire = (
  metadata: Public.AnyMetadata | undefined,
): Wire.AnyJSON =>
  metadata === undefined || metadata === null
    ? null
    : (metadataObjectToWire(metadata, '') as Wire.AnyJSON)

export const metadataFromWire = (metadata: Wire.AnyJSON): Public.AnyMetadata =>
  (metadata ?? {}) as Public.AnyMetadata

export const optionalMetadataFromWire = (
  metadata: Wire.AnyJSON,
): Public.AnyMetadata | undefined =>
  (metadata ?? undefined) as Public.AnyMetadata | undefined

// MARK: Filters

export const dateFilterToWire = (
  filter: Public.DateFilter | undefined,
): Wire.DateFilter | undefined =>
  filter && {
    ...filter,
    startDate: optionalDateToWire(filter.startDate, 'filter.date.startDate'),
    endDate: optionalDateToWire(filter.endDate, 'filter.date.endDate'),
  }

export const metadataPredicateToWire = (
  predicate: Public.PredicateWithMetadataKey | undefined,
): Wire.PredicateWithMetadataKey | undefined => {
  if (predicate === undefined) {
    return undefined
  }
  const { value, ...rest } = predicate
  return typeof value === 'object'
    ? { ...rest, dateValue: dateToWire(value, 'filter.metadata.value') }
    : { ...rest, value }
}

// MARK: Samples

export const deletedSampleFromWire = (
  sample: Wire.DeletedSample,
): Public.DeletedSample => ({
  ...sample,
  metadata: optionalMetadataFromWire(sample.metadata),
})

type WireSampleKeys = 'startDate' | 'endDate' | 'metadata'

/** Converts what every sample has in common; the rest of `TSample` is kept. */
export const sampleFromWire = <TSample extends Wire.BaseSample>(
  sample: TSample,
): Omit<TSample, WireSampleKeys> & Pick<Public.BaseSample, WireSampleKeys> => ({
  ...sample,
  startDate: new Date(sample.startDate),
  endDate: new Date(sample.endDate),
  metadata: metadataFromWire(sample.metadata),
})
