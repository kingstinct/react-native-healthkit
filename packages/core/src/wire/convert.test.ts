import { describe, expect, test } from 'bun:test'
import {
  dateFilterToWire,
  dateFromWire,
  dateToWire,
  deletedSampleFromWire,
  metadataFromWire,
  metadataPredicateToWire,
  metadataToWire,
  optionalDateFromWire,
  optionalDateToWire,
  sampleFromWire,
} from './convert'

const ms = Date.UTC(2026, 11, 23, 10, 20, 30, 123)

describe('dates', () => {
  test('round-trip to the millisecond, including before 1970', () => {
    for (const time of [ms, 0, -1, -62135596800000]) {
      expect(dateFromWire(dateToWire(new Date(time), 'date'))).toEqual(
        new Date(time),
      )
    }
  })

  test('sub-millisecond values from HealthKit are truncated', () => {
    expect(dateFromWire(ms + 0.999).getTime()).toBe(ms)
  })

  test('an invalid date throws and names the field', () => {
    expect(() => dateToWire(new Date('nope'), 'startDate')).toThrow(
      new RangeError('[react-native-healthkit] startDate is an invalid Date'),
    )
  })

  test.each([
    ['2026-12-23'],
    [ms],
    [null],
    [{}],
  ])('%p is not a date', (value) => {
    expect(() => dateToWire(value as unknown as Date, 'startDate')).toThrow(
      new TypeError('[react-native-healthkit] startDate must be a Date'),
    )
  })

  test('optional dates stay undefined, but null is not a date', () => {
    expect(optionalDateToWire(undefined, 'date')).toBeUndefined()
    expect(optionalDateFromWire(undefined)).toBeUndefined()
    expect(optionalDateFromWire(0)).toEqual(new Date(0))
    expect(() => optionalDateToWire(null as unknown as undefined, 'd')).toThrow(
      TypeError,
    )
  })
})

describe('metadata', () => {
  test('is passed through untouched', () => {
    const metadata = {
      HKWasUserEntered: true,
      zero: 0,
      dateLike: '2026-12-23T10:20:30.123Z',
      epochLike: ms,
      startDate: '2026-12-23',
      nested: { startDate: 1 },
      nothing: null,
    }
    expect(metadataToWire(metadata)).toBe(metadata)
    expect(metadataFromWire(metadata)).toBe(metadata)
  })

  test('absent metadata is null on the wire and {} for a sample', () => {
    expect(metadataToWire(undefined)).toBeNull()
    expect(metadataFromWire(null)).toEqual({})
  })

  test('bigint, which JSON.stringify rejects, becomes a number', () => {
    const metadata = { big: 12n, text: 'a' }
    expect(metadataToWire(metadata)).toEqual({ big: 12, text: 'a' })
    expect(metadata.big).toBe(12n)
  })

  test.each([
    [Number.NaN],
    [Infinity],
    [-Infinity],
  ])('%p throws, because JSON would turn it into null', (value) => {
    expect(() => metadataToWire({ score: value })).toThrow(
      `[react-native-healthkit] metadata value for "score" must be a finite number, got ${value}`,
    )
  })
})

describe('nested metadata', () => {
  test.each([
    [
      { a: { b: [1, Number.NaN] } },
      '"a.b[1]" must be a finite number, got NaN',
    ],
    [{ a: [{ c: -Infinity }] }, '"a[0].c" must be a finite number'],
    [{ a: 10n ** 400n }, '"a" must be a finite number, got Infinity'],
    [{ when: new Date(Number.NaN) }, 'for "when" is an invalid Date'],
    [{ a: { when: [new Date('x')] } }, 'for "a.when[0]" is an invalid Date'],
  ])('%# names the key path', (metadata, message) => {
    expect(() => metadataToWire(metadata as never)).toThrow(message)
  })

  test('bigint is converted at any depth without changing the input', () => {
    const metadata = { a: { b: [1n, 2] }, c: { d: 1 } }
    const wire = metadataToWire(metadata) as typeof metadata
    expect(wire as unknown).toEqual({ a: { b: [1, 2] }, c: { d: 1 } })
    expect(wire.c).toBe(metadata.c)
    expect(metadata.a.b[0]).toBe(1n)
  })

  test('a valid Date is left for JSON to write as an ISO string', () => {
    const metadata = { a: { when: new Date(ms) }, list: [true, null, 'x'] }
    const wire = metadataToWire(metadata as never)
    expect(wire as unknown).toBe(metadata)
    expect(JSON.stringify(wire)).toBe(
      '{"a":{"when":"2026-12-23T10:20:30.123Z"},"list":[true,null,"x"]}',
    )
  })
})

describe('filters', () => {
  test('converts the dates and keeps the options', () => {
    expect(
      dateFilterToWire({ startDate: new Date(ms), strictStartDate: true }),
    ).toEqual({ startDate: ms, endDate: undefined, strictStartDate: true })
    expect(dateFilterToWire(undefined)).toBeUndefined()
  })

  test('names the invalid date of a filter', () => {
    expect(() => dateFilterToWire({ endDate: new Date(Number.NaN) })).toThrow(
      'filter.date.endDate is an invalid Date',
    )
  })

  test('a Date metadata value is kept apart from a number', () => {
    const withMetadataKey = 'key'
    expect(
      metadataPredicateToWire({ withMetadataKey, value: new Date(ms) }),
    ).toEqual({ withMetadataKey, dateValue: ms })
    expect(metadataPredicateToWire({ withMetadataKey, value: ms })).toEqual({
      withMetadataKey,
      value: ms,
    })
    expect(metadataPredicateToWire({ withMetadataKey, value: false })).toEqual({
      withMetadataKey,
      value: false,
    })
    expect(metadataPredicateToWire({ withMetadataKey })).toEqual({
      withMetadataKey,
    })
  })
})

describe('samples', () => {
  const wire = {
    uuid: 'a',
    startDate: ms,
    endDate: ms + 1000,
    metadata: { startDate: 'mine' },
    hasUndeterminedDuration: false,
    sampleType: {
      identifier: 'x',
      allowsRecalibrationForEstimates: false,
      isMinimumDurationRestricted: false,
      isMaximumDurationRestricted: false,
    },
    sourceRevision: {
      source: { name: 'n', bundleIdentifier: 'b' },
      operatingSystemVersion: '26.0.0',
    },
    extra: 'kept',
  }

  test('converts only the sample fields', () => {
    expect(sampleFromWire(wire)).toEqual({
      ...wire,
      startDate: new Date(ms),
      endDate: new Date(ms + 1000),
    })
  })

  test('a deleted sample without metadata has none', () => {
    expect(
      deletedSampleFromWire({ uuid: 'a', metadata: null }).metadata,
    ).toBeUndefined()
    expect(deletedSampleFromWire({ uuid: 'a', metadata: {} }).metadata).toEqual(
      {},
    )
  })
})
