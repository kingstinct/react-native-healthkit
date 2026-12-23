import {
  deleteObjects,
  getRequestStatusForAuthorization,
  getWorkoutRoutes,
  queryCategorySamples,
  queryCorrelationSamples,
  queryQuantitySamples,
  queryQuantitySamplesWithAnchor,
  querySources,
  queryStatisticsCollectionForQuantity,
  queryStatisticsForQuantitySeparateBySource,
  queryWorkoutSamples,
  saveCategorySample,
  saveCorrelationSample,
  saveQuantitySample,
  saveWorkoutSample,
} from '@kingstinct/exact-healthkit'
import type { Answer, Sources } from './app.contract.d.ts'

// The suite writes the id `exact new` gave the app.
export const appId = '__APP_ID__'
export const grants =
  'device.health-read purpose.health\ndevice.health-write purpose.healthWrite'

const STEPS = 'HKQuantityTypeIdentifierStepCount'
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned'
const FLIGHTS = 'HKQuantityTypeIdentifierFlightsClimbed'
const MINDFUL = 'HKCategoryTypeIdentifierMindfulSession'
const PRESSURE = 'HKCorrelationTypeIdentifierBloodPressure'

const code = (e: unknown) => (e as { code?: string }).code ?? `${e}`
/** 12 or 13 October 2026, `hour`:`minute` UTC. */
const at = (day: number, hour: number, minute = 0) =>
  Date.UTC(2026, 9, day, hour, minute)

// A filter's fields are all written; `null` is a field left out.
const none = {
  uuid: null,
  uuids: null,
  metadata: null,
  date: null,
  workoutUuid: null,
  sourceBundleIdentifiers: null,
}
const between = (startDate: number, endDate: number) => ({
  ...none,
  date: { startDate, endDate, strictStartDate: null, strictEndDate: null },
})
const combined = { anyOf: null, allOf: null, noneOf: null }
const id = (uuid: string) => ({ ...none, uuid })
const only = (uuid: string) => ({ ...id(uuid), ...combined })
type Base = ReturnType<typeof id> | ReturnType<typeof between>
/** The fixture's step sample of 12 October, `hour`:00 UTC. */
const stepAt = (hour: number) => `00000000-0000-4000-8000-0000000000${hour}`

const sources: Sources = {
  // 12 October 2026 from 17:00 UTC, by uuid-less date filter, and with the
  // 17:00 sample left out by `noneOf`.
  filtered: async () => {
    try {
      const day = await queryQuantitySamples({
        identifier: STEPS,
        ascending: true,
        filter: {
          ...between(at(12, 17), at(13, 0)),
          ...combined,
          noneOf: [id(stepAt(17))],
        },
      })
      return { text: day.map((s) => s.quantity).join(',') }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
  heart: async () => {
    try {
      const samples = await queryQuantitySamples({
        identifier: 'HKQuantityTypeIdentifierHeartRate',
        limit: 0,
        ascending: true,
        unit: 'count/min',
      })
      const days = await queryStatisticsCollectionForQuantity({
        identifier: 'HKQuantityTypeIdentifierHeartRate',
        statistics: ['discreteMax'],
        unit: 'count/min',
        anchorDate: Date.UTC(2026, 9, 11),
        intervalComponents: {
          minute: null,
          hour: null,
          day: 1,
          month: null,
          year: null,
        },
      })
      const max = days.map((d) => d.maximumQuantity?.quantity ?? '-').join(',')
      return { text: `${samples.map((s) => s.quantity).join(',')} max ${max}` }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
  // The steps of 12 October 17:00–20:00 UTC (1020, 640, 420) under each
  // combination, as HealthKit predicates them: noneOf is NOT(AND(…)).
  filters: async () => {
    try {
      const window = between(at(12, 17), at(12, 20))
      const read = async (filter: {
        anyOf?: Base[]
        allOf?: Base[]
        noneOf?: Base[]
      }) => {
        const found = await queryQuantitySamples({
          identifier: STEPS,
          ascending: true,
          filter: { ...window, ...combined, ...filter },
        })
        return found.map((s) => s.quantity).join(',')
      }
      const texts = await Promise.all([
        // Neither sample is both uuids: nothing is left out.
        read({
          noneOf: [id(stepAt(17)), id(stepAt(18))],
        }),
        // Only the 17:00 sample is both.
        read({
          noneOf: [id(stepAt(17)), between(at(12, 17), at(12, 18))],
        }),
        read({
          anyOf: [id(stepAt(17)), id(stepAt(19))],
        }),
        read({
          allOf: [
            between(at(12, 17), at(12, 19)),
            between(at(12, 18), at(12, 20)),
          ],
        }),
      ])
      return { text: texts.join(' | ') }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
  // Flights climbed, written by two sources: the fixture's Health and Watch.
  bySource: async () => {
    try {
      const [found, stats] = await Promise.all([
        querySources({ identifier: FLIGHTS }),
        queryStatisticsForQuantitySeparateBySource({
          identifier: FLIGHTS,
          statistics: ['cumulativeSum'],
          unit: 'count',
        }),
      ])
      const ids = found.map((s) => s.bundleIdentifier).sort()
      const sums = stats
        .map((s) => `${s.source.bundleIdentifier}=${s.sumQuantity?.quantity}`)
        .sort()
      return { text: `${ids.join(',')} | ${sums.join(',')}` }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
  // Each bad argument's failure: a unit HealthKit cannot parse, a type no
  // app may share, an unknown workout and an anchor this package never gave.
  errors: async () => {
    const failure = async (call: () => Promise<unknown>) => {
      try {
        await call()
        return 'ok'
      } catch (e) {
        return code(e)
      }
    }
    const codes = await Promise.all([
      failure(() =>
        queryQuantitySamples({ identifier: STEPS, unit: 'notaunit', limit: 1 }),
      ),
      failure(() =>
        getRequestStatusForAuthorization({
          toShare: ['HKQuantityTypeIdentifierWalkingHeartRateAverage'],
        }),
      ),
      failure(() =>
        getWorkoutRoutes({
          workoutUuid: '00000000-0000-4000-8004-0000000000ff',
        }),
      ),
      failure(() =>
        queryQuantitySamplesWithAnchor({
          identifier: STEPS,
          anchor: 'garbage',
          limit: 1,
        }),
      ),
    ])
    return { text: codes.join(',') }
  },
  // Two pages of five, then a sample saved and deleted: read from the
  // second page's anchor, it is among the deleted and not the samples.
  paging: async () => {
    try {
      const first = await queryQuantitySamplesWithAnchor({
        identifier: STEPS,
        limit: 5,
      })
      const second = await queryQuantitySamplesWithAnchor({
        identifier: STEPS,
        limit: 5,
        anchor: first.newAnchor,
      })
      const saved = await saveQuantitySample({
        identifier: STEPS,
        unit: 'count',
        value: 7,
        startDate: at(13, 9),
        endDate: at(13, 9, 10),
      })
      const deleted = await deleteObjects({
        identifier: STEPS,
        filter: only(saved.uuid),
      })
      const after = await queryQuantitySamplesWithAnchor({
        identifier: STEPS,
        limit: 0,
        anchor: second.newAnchor,
      })
      const firstIds = new Set(first.samples.map((s) => s.uuid))
      const overlap = second.samples.some((s) => firstIds.has(s.uuid))
      const reported = after.deletedSamples.some((d) => d.uuid === saved.uuid)
      const listed = after.samples.some((s) => s.uuid === saved.uuid)
      return {
        text: [
          `${first.samples.length},${second.samples.length}`,
          overlap ? 'overlap' : 'disjoint',
          `deleted ${deleted}`,
          reported ? 'reported' : 'unreported',
          listed ? 'listed' : 'gone',
        ].join(' '),
      }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
  // A mindful session, a walk with its energy sample and a blood pressure
  // correlation, each read back by uuid; the walk's energy by its workout.
  saveOthers: async () => {
    try {
      const mindful = await saveCategorySample({
        identifier: MINDFUL,
        value: 0,
        startDate: at(13, 9),
        endDate: at(13, 9, 10),
      })
      const walk = await saveWorkoutSample({
        workoutActivityType: 52,
        quantities: [
          {
            quantityType: ENERGY,
            quantity: 50,
            unit: 'kcal',
            startDate: at(13, 10),
            endDate: at(13, 10, 30),
            metadata: null,
          },
        ],
        startDate: at(13, 10),
        endDate: at(13, 10, 30),
        totals: { distance: 2000, energyBurned: 50 },
      })
      const pressure = (type: string, quantity: number) => ({
        quantityType: `HKQuantityTypeIdentifierBloodPressure${type}`,
        quantity,
        unit: 'mmHg',
        startDate: at(13, 11),
        endDate: at(13, 11),
        metadata: null,
      })
      const bp = await saveCorrelationSample({
        identifier: PRESSURE,
        quantitySamples: [pressure('Systolic', 120), pressure('Diastolic', 80)],
        startDate: at(13, 11),
        endDate: at(13, 11),
      })
      const [sessions, walks, pressures, energy] = await Promise.all([
        queryCategorySamples({
          identifier: MINDFUL,
          filter: only(mindful.uuid),
        }),
        queryWorkoutSamples({
          filter: {
            ...only(walk.uuid),
            workoutActivityType: null,
            duration: null,
          },
        }),
        queryCorrelationSamples({
          identifier: PRESSURE,
          filter: only(bp.uuid),
        }),
        queryQuantitySamples({
          identifier: ENERGY,
          filter: { ...none, ...combined, workoutUuid: walk.uuid },
        }),
      ])
      const values = pressures
        .flatMap((c) => c.quantitySamples.map((q) => q.quantity))
        .sort((a, b) => b - a)
      return {
        text: [
          `mindful ${sessions.map((s) => s.value).join(',')}`,
          `workout ${walks.map((w) => `${w.workoutActivityType} ${w.totalDistance?.quantity} ${w.totalDistance?.unit}`).join(',')}`,
          `bp ${values.join(',')}`,
          `energy ${energy.map((s) => s.quantity).join(',')}`,
        ].join(' | '),
      }
    } catch (e) {
      return { text: `error ${code(e)}` }
    }
  },
}

export const answer: Answer = (source, args, store, storage) =>
  sources[source](args, store, storage)
