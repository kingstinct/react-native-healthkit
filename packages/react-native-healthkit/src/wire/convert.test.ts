import { afterEach, describe, expect, jest, test } from 'bun:test'
import {
  CategoryTypes,
  Characteristics,
  Core,
  CorrelationTypes,
  Electrocardiograms,
  HeartbeatSeries,
  Medication,
  QuantityTypes,
  StateOfMind,
  Workouts,
} from '../modules'
import { CoreModule } from '../specs/CoreModule.nitro'
import { WorkoutProxy as NativeWorkoutProxy } from '../specs/WorkoutProxy.nitro'
import type { FilterForSamples, WorkoutProxy } from '../types'
import {
  ComparisonPredicateOperator,
  WorkoutActivityType,
  WorkoutEventType,
} from '../types'
import {
  quantitySampleFromWire,
  samplesFilterToWire,
  workoutFromWire,
  workoutsFilterToWire,
} from './convert'

const start = new Date('2026-12-23T10:00:00.123Z')
const end = new Date('2026-12-23T11:00:00.456Z')
const invalid = new Date(Number.NaN)

const heartRate = 'HKQuantityTypeIdentifierHeartRate' as const

/** The mocked native side; every module shares it, see test-setup.ts. */
const native = CoreModule.prototype as unknown as Record<
  string,
  ReturnType<typeof jest.fn>
>
const mockNative = (name: string, result?: unknown) => {
  native[name] ??= jest.fn()
  native[name].mockReset()
  native[name].mockReturnValue(Promise.resolve(result))
  return native[name]
}

const wireSample = (index = 0) => ({
  uuid: `${index}`,
  sampleType: {
    identifier: heartRate,
    allowsRecalibrationForEstimates: false,
    isMinimumDurationRestricted: false,
    isMaximumDurationRestricted: false,
  },
  sourceRevision: {
    source: { name: 'Health', bundleIdentifier: 'com.apple.Health' },
    operatingSystemVersion: '26.0.0',
  },
  device: undefined,
  hasUndeterminedDuration: false,
  startDate: start.getTime() + index,
  endDate: end.getTime() + index,
  metadata: { HKWasUserEntered: true, startDate: '2026-12-23' },
})

const wireQuantitySample = (index = 0) => ({
  ...wireSample(index),
  quantityType: heartRate,
  quantity: 60,
  unit: 'count/min',
})

const wireStatistics = {
  sources: [],
  sumQuantity: { unit: 'count', quantity: 1 },
  mostRecentQuantityDateInterval: {
    from: start.getTime(),
    to: end.getTime(),
  },
  startDate: start.getTime(),
  endDate: end.getTime(),
}

const createWorkout = (state: Record<string, unknown>) => {
  const workout = Object.create(NativeWorkoutProxy.prototype)
  workout.state = state
  return workout as NativeWorkoutProxy
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('filters', () => {
  test('converts the base and every nested OR, AND and NOT', () => {
    const base = {
      date: { startDate: start, endDate: end, strictEndDate: true },
      metadata: { withMetadataKey: 'k', value: start },
    }
    const wire = {
      date: {
        startDate: start.getTime(),
        endDate: end.getTime(),
        strictEndDate: true,
      },
      metadata: { withMetadataKey: 'k', dateValue: start.getTime() },
    }
    const filter: FilterForSamples = {
      uuids: ['a'],
      ...base,
      OR: [base, { date: { startDate: start } }],
      AND: [base],
      NOT: [{ metadata: { withMetadataKey: 'k', value: 1 } }],
    }
    const expected = {
      uuids: ['a'],
      ...wire,
      OR: [wire, { date: { startDate: start.getTime() } }],
      AND: [wire],
      NOT: [{ metadata: { withMetadataKey: 'k', value: 1 } }],
    }

    expect(samplesFilterToWire(filter)).toEqual(expected)
    expect(
      workoutsFilterToWire({
        ...filter,
        workoutActivityType: WorkoutActivityType.running,
        duration: {
          predicateOperator: ComparisonPredicateOperator.greaterThan,
          durationInSeconds: 60,
        },
      }),
    ).toEqual({
      ...expected,
      workoutActivityType: WorkoutActivityType.running,
      duration: {
        predicateOperator: ComparisonPredicateOperator.greaterThan,
        durationInSeconds: 60,
      },
    })
    // The caller's filter is not modified
    expect(filter.date?.startDate).toBe(start)
  })

  test('an invalid date in a nested filter throws', () => {
    expect(() =>
      samplesFilterToWire({ NOT: [{ date: { startDate: invalid } }] }),
    ).toThrow('filter.date.startDate is an invalid Date')
  })

  test('workouts and sources are passed as the same native objects', () => {
    const workout = workoutFromWire(createWorkout({}))
    const source = { name: 'a' } as never
    const wire = samplesFilterToWire({ workout, sources: [source] })
    expect(wire.workout as unknown).toBe(workout)
    expect(wire.sources?.[0]).toBe(source)
  })
})

describe('modules', () => {
  test('saving converts dates and metadata both ways', async () => {
    const save = mockNative('saveQuantitySample', wireQuantitySample())
    const metadata = { HKWasUserEntered: true }

    const saved = await QuantityTypes.saveQuantitySample(
      heartRate,
      'count/min',
      60,
      start,
      end,
      metadata,
    )

    expect(save.mock.calls[0]).toEqual([
      heartRate,
      'count/min',
      60,
      start.getTime(),
      end.getTime(),
      metadata,
    ])
    expect(saved?.startDate).toEqual(start)
    expect(saved?.endDate).toEqual(end)
    expect(saved?.metadata as unknown).toEqual({
      HKWasUserEntered: true,
      startDate: '2026-12-23',
    })
  })

  test('without metadata native gets null, and undefined stays undefined', async () => {
    const save = mockNative('saveQuantitySample', undefined)
    expect(
      await QuantityTypes.saveQuantitySample(
        heartRate,
        'count/min',
        1,
        start,
        end,
      ),
    ).toBeUndefined()
    expect(save.mock.calls[0]?.[5]).toBeNull()
  })

  test('invalid arguments reject, and never reach native', async () => {
    const save = mockNative('saveQuantitySample')
    const promise = QuantityTypes.saveQuantitySample(
      heartRate,
      'count/min',
      1,
      start,
      invalid,
    )
    expect(promise).rejects.toThrow('end is an invalid Date')
    await promise.catch(() => undefined)
    expect(save).not.toHaveBeenCalled()
  })

  test('native rejections pass through unchanged', async () => {
    const error = new Error('[react-native-healthkit] nope')
    mockNative('queryQuantitySamples').mockReturnValue(Promise.reject(error))
    expect(
      QuantityTypes.queryQuantitySamples(heartRate, { limit: 1 }),
    ).rejects.toBe(error)
  })

  test('options keep everything but the filter', async () => {
    const query = mockNative('queryQuantitySamplesWithAnchor', {
      samples: [wireQuantitySample()],
      deletedSamples: [{ uuid: 'd', metadata: {} }],
      newAnchor: 'next',
    })
    const response = await QuantityTypes.queryQuantitySamplesWithAnchor(
      heartRate,
      {
        limit: 5,
        anchor: 'anchor',
        unit: 'count/min',
        filter: { date: { startDate: start } },
      },
    )
    expect(query.mock.calls[0]?.[1]).toEqual({
      limit: 5,
      anchor: 'anchor',
      unit: 'count/min',
      filter: { date: { startDate: start.getTime() } },
    })
    expect(response.samples[0]?.startDate).toEqual(start)
    expect(response.deletedSamples).toEqual([{ uuid: 'd', metadata: {} }])
    expect(response.newAnchor).toBe('next')
  })

  test('statistics', async () => {
    const expected = {
      sources: [],
      sumQuantity: { unit: 'count', quantity: 1 },
      mostRecentQuantityDateInterval: { from: start, to: end },
      startDate: start,
      endDate: end,
    }
    const query = mockNative('queryStatisticsCollectionForQuantity', [
      wireStatistics,
      { sources: [] },
    ])
    const statistics = await QuantityTypes.queryStatisticsCollectionForQuantity(
      heartRate,
      ['mostRecent'],
      start,
      { day: 1 },
    )
    expect(query.mock.calls[0]?.[2]).toBe(start.getTime())
    expect(statistics).toEqual([expected, { sources: [] }])
  })

  test('correlations convert both kinds of objects', async () => {
    const category = {
      ...wireSample(),
      categoryType: 'HKCategoryTypeIdentifierFever',
      value: 1,
    }
    const save = mockNative('saveCorrelationSample', {
      ...wireSample(),
      correlationType: 'HKCorrelationTypeIdentifierFood',
      objects: [wireQuantitySample(), category],
    })
    const correlation = await CorrelationTypes.saveCorrelationSample(
      'HKCorrelationTypeIdentifierFood',
      [
        {
          quantityType: heartRate,
          quantity: 1,
          unit: 'count/min',
          startDate: start,
          endDate: end,
        },
        {
          categoryType: 'HKCategoryTypeIdentifierFever',
          value: 1,
          start,
          end,
          metadata: {},
        },
      ],
      start,
      end,
    )
    expect(save.mock.calls[0]?.[1]).toEqual([
      {
        quantityType: heartRate,
        quantity: 1,
        unit: 'count/min',
        startDate: start.getTime(),
        endDate: end.getTime(),
        metadata: null,
      },
      {
        categoryType: 'HKCategoryTypeIdentifierFever',
        value: 1,
        start: start.getTime(),
        end: end.getTime(),
        metadata: {},
      },
    ])
    expect(correlation?.objects.map((object) => object.startDate)).toEqual([
      start,
      start,
    ])
  })

  test('other modules', async () => {
    native.getDateOfBirth = jest.fn(() => 0)
    expect(Characteristics.getDateOfBirth()).toEqual(new Date(0))
    native.getDateOfBirth = jest.fn(() => undefined)
    expect(Characteristics.getDateOfBirth()).toBeUndefined()

    mockNative('getEarliestAuthorizedSampleDates', { a: start.getTime() })
    expect(await Core.getEarliestAuthorizedSampleDates([heartRate])).toEqual({
      a: start,
    })

    mockNative('queryMedicationEvents', [
      { ...wireSample(), scheduledDate: end.getTime() },
      wireSample(),
    ])
    const events = await Medication.queryMedicationEvents({ limit: 0 })
    expect(events.map((event) => event.scheduledDate)).toEqual([end, undefined])

    const save = mockNative('saveStateOfMindSample', wireSample())
    const sample = await StateOfMind.saveStateOfMindSample(start, 1, 0, [], [])
    expect(save.mock.calls[0]).toEqual([start.getTime(), 1, 0, [], [], null])
    expect(sample?.startDate).toEqual(start)
  })
})

describe('workouts', () => {
  const wireEvent = {
    type: WorkoutEventType.pause,
    startDate: start.getTime(),
    endDate: end.getTime(),
    metadata: {},
  }
  const wireActivity = {
    uuid: 'activity',
    startDate: start.getTime(),
    endDate: end.getTime(),
    duration: 1,
    activityType: WorkoutActivityType.running,
  }
  const publicEvent = { ...wireEvent, startDate: start, endDate: end }
  const publicActivity = { ...wireActivity, startDate: start, endDate: end }

  const query = async (state: Record<string, unknown>) => {
    const workout = createWorkout(state)
    mockNative('queryWorkoutSamples', [workout])
    const [result] = await Workouts.queryWorkoutSamples({ limit: 1 })
    return { workout, result: result as WorkoutProxy }
  }

  test('properties are converted on the native object itself', async () => {
    const { workout, result } = await query({
      uuid: 'w',
      startDate: start.getTime(),
      endDate: end.getTime(),
      metadata: { a: 1 },
      events: [wireEvent],
      activities: [wireActivity],
    })
    expect(result as unknown).toBe(workout)
    expect(result.uuid).toBe('w')
    expect(result.startDate).toEqual(start)
    expect(result.endDate).toEqual(end)
    expect(result.metadata).toEqual({ a: 1 })
    expect(result.events).toEqual([publicEvent])
    expect(result.activities).toEqual([publicActivity])
  })

  test('absent events and activities stay absent', async () => {
    const { result } = await query({})
    expect(result.events).toBeUndefined()
    expect(result.activities).toBeUndefined()
  })

  test('toJSON, and with it JSON.stringify, has dates', async () => {
    const { result } = await query({
      toJSON: () => ({ ...wireSample(), events: [wireEvent] }),
    })
    expect(result.toJSON().startDate).toEqual(start)
    expect(result.toJSON().events).toEqual([publicEvent])
    expect(JSON.parse(JSON.stringify(result)).startDate).toBe(
      start.toISOString(),
    )
  })

  test('methods convert arguments and results', async () => {
    const location = {
      altitude: 1,
      course: 1,
      horizontalAccuracy: 1,
      latitude: 1,
      longitude: 1,
      speed: 1,
      verticalAccuracy: 1,
    }
    const saveWorkoutRoute = jest.fn(async () => true)
    const { result } = await query({
      saveWorkoutRoute,
      getWorkoutRoutes: async () => [
        { locations: [{ ...location, date: start.getTime() }] },
      ],
      getStatistic: async (type: string) =>
        type === heartRate ? wireStatistics : undefined,
      getAllStatistics: async () => ({ [heartRate]: wireStatistics }),
      getWorkoutPlan: async () => ({ id: 'plan' }),
    })

    await result.saveWorkoutRoute([{ ...location, date: start }])
    expect(saveWorkoutRoute).toHaveBeenCalledWith([
      { ...location, date: start.getTime() },
    ])
    expect((await result.getWorkoutRoutes())[0]?.locations[0]?.date).toEqual(
      start,
    )
    expect((await result.getStatistic(heartRate))?.startDate).toEqual(start)
    expect(
      await result.getStatistic('HKQuantityTypeIdentifierStepCount'),
    ).toBeUndefined()
    expect((await result.getAllStatistics())[heartRate]?.endDate).toEqual(end)
    expect((await result.getWorkoutPlan())?.id).toBe('plan')
  })
})

describe('invalid arguments reject', () => {
  const sample = {
    quantityType: heartRate,
    quantity: 1,
    unit: 'count/min',
    startDate: invalid,
    endDate: end,
  }
  const filter = { date: { startDate: invalid } }
  const options = { limit: 1, filter }
  const step = { day: 1 }
  const workout = workoutFromWire(
    createWorkout({ saveWorkoutRoute: jest.fn() }),
  )

  // Every Promise-returning override that has something to convert
  const calls: Record<string, () => Promise<unknown>> = {
    querySources: () => Core.querySources(heartRate, filter),
    deleteObjects: () => Core.deleteObjects(heartRate, filter),
    queryActivitySummary: () => Core.queryActivitySummary(filter),
    queryMedicationEvents: () => Medication.queryMedicationEvents(options),
    queryMedicationEventsWithAnchor: () =>
      Medication.queryMedicationEventsWithAnchor(options),
    saveWorkoutSample: () =>
      Workouts.saveWorkoutSample(
        WorkoutActivityType.running,
        [sample],
        start,
        end,
      ),
    queryWorkoutSamples: () => Workouts.queryWorkoutSamples(options),
    queryWorkoutSamplesWithAnchor: () =>
      Workouts.queryWorkoutSamplesWithAnchor(options),
    saveQuantitySample: () =>
      QuantityTypes.saveQuantitySample(heartRate, 'count/min', 1, invalid, end),
    queryQuantitySamples: () =>
      QuantityTypes.queryQuantitySamples(heartRate, options),
    queryQuantitySamplesWithAnchor: () =>
      QuantityTypes.queryQuantitySamplesWithAnchor(heartRate, options),
    queryStatisticsForQuantity: () =>
      QuantityTypes.queryStatisticsForQuantity(heartRate, [], { filter }),
    queryStatisticsForQuantitySeparateBySource: () =>
      QuantityTypes.queryStatisticsForQuantitySeparateBySource(heartRate, [], {
        filter,
      }),
    queryStatisticsCollectionForQuantity: () =>
      QuantityTypes.queryStatisticsCollectionForQuantity(
        heartRate,
        [],
        invalid,
        step,
      ),
    queryStatisticsCollectionForQuantitySeparateBySource: () =>
      QuantityTypes.queryStatisticsCollectionForQuantitySeparateBySource(
        heartRate,
        [],
        invalid,
        step,
      ),
    saveCategorySample: () =>
      CategoryTypes.saveCategorySample(
        'HKCategoryTypeIdentifierFever',
        1,
        invalid,
        end,
      ),
    queryCategorySamples: () =>
      CategoryTypes.queryCategorySamples(
        'HKCategoryTypeIdentifierFever',
        options,
      ),
    queryCategorySamplesWithAnchor: () =>
      CategoryTypes.queryCategorySamplesWithAnchor(
        'HKCategoryTypeIdentifierFever',
        options,
      ),
    saveCorrelationSample: () =>
      CorrelationTypes.saveCorrelationSample(
        'HKCorrelationTypeIdentifierFood',
        [sample],
        start,
        end,
      ),
    queryCorrelationSamples: () =>
      CorrelationTypes.queryCorrelationSamples(
        'HKCorrelationTypeIdentifierFood',
        options,
      ),
    queryCorrelationSamplesWithAnchor: () =>
      CorrelationTypes.queryCorrelationSamplesWithAnchor(
        'HKCorrelationTypeIdentifierFood',
        options,
      ),
    queryElectrocardiogramSamples: () =>
      Electrocardiograms.queryElectrocardiogramSamples(options),
    queryElectrocardiogramSamplesWithAnchor: () =>
      Electrocardiograms.queryElectrocardiogramSamplesWithAnchor({
        ...options,
        includeVoltages: false,
      }),
    queryHeartbeatSeriesSamples: () =>
      HeartbeatSeries.queryHeartbeatSeriesSamples(options),
    queryHeartbeatSeriesSamplesWithAnchor: () =>
      HeartbeatSeries.queryHeartbeatSeriesSamplesWithAnchor(options),
    queryStateOfMindSamples: () => StateOfMind.queryStateOfMindSamples(options),
    queryStateOfMindSamplesWithAnchor: () =>
      StateOfMind.queryStateOfMindSamplesWithAnchor(options),
    saveStateOfMindSample: () =>
      StateOfMind.saveStateOfMindSample(invalid, 1, 0, [], []),
    saveWorkoutRoute: () =>
      workout.saveWorkoutRoute([
        {
          altitude: 1,
          course: 1,
          date: invalid,
          horizontalAccuracy: 1,
          latitude: 1,
          longitude: 1,
          speed: 1,
          verticalAccuracy: 1,
        },
      ]),
  }

  test.each(Object.keys(calls))('%s', async (name) => {
    // A synchronous throw would fail here, outside the promise
    const promise = calls[name]?.()
    const error = await promise?.then(
      () => undefined,
      (reason: unknown) => reason,
    )
    expect(error).toBeInstanceOf(RangeError)
    expect(String(error)).toContain('is an invalid Date')
  })
})

test('converts large arrays without sharing or losing samples', () => {
  const wire = Array.from({ length: 10_000 }, (_, i) => wireQuantitySample(i))
  const samples = wire.map(quantitySampleFromWire)
  expect(samples).toHaveLength(10_000)
  expect(samples[9_999]?.startDate).toEqual(new Date(start.getTime() + 9_999))
  expect(samples[9_999]?.metadata).toBe(wire[9_999]?.metadata as never)
  expect(samples.every((s) => s.startDate instanceof Date)).toBe(true)
})
