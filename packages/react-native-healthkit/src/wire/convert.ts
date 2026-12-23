import {
  adoptPrototype,
  dateFilterToWire,
  dateFromWire,
  dateToWire,
  deletedSampleFromWire,
  extendPrototype,
  metadataPredicateToWire,
  metadataToWire,
  optionalDateFromWire,
  optionalMetadataFromWire,
  sampleFromWire,
} from '@react-native-healthkit/core/wire'
import { WorkoutProxy as NativeWorkoutProxy } from '../specs/WorkoutProxy.nitro'
import type * as Public from '../types'
import type {
  ElectrocardiogramSample,
  ElectrocardiogramSamplesWithAnchorResponse,
} from '../types/ElectrocardiogramSample'
import type * as Wire from './types'

// One converter per shape, never a walk over whatever is there: only the fields
// named here are touched, so metadata and strings that look like dates are not.
// `...rest` can't leak an unconverted date, because its type wouldn't match.

// MARK: Filters

const samplesFilterBaseToWire = (
  filter: Public.FilterForSamplesBase,
): Wire.FilterForSamplesBase => ({
  ...filter,
  metadata: metadataPredicateToWire(filter.metadata),
  date: dateFilterToWire(filter.date),
  // The instance is the native one; only its public type differs
  workout: filter.workout as NativeWorkoutProxy | undefined,
})

export const samplesFilterToWire = (
  filter: Public.FilterForSamples,
): Wire.FilterForSamples => ({
  ...samplesFilterBaseToWire(filter),
  OR: filter.OR?.map(samplesFilterBaseToWire),
  NOT: filter.NOT?.map(samplesFilterBaseToWire),
  AND: filter.AND?.map(samplesFilterBaseToWire),
})

const workoutsFilterBaseToWire = (
  filter: Public.FilterForWorkoutsBase,
): Wire.FilterForWorkoutsBase => ({
  ...filter,
  metadata: metadataPredicateToWire(filter.metadata),
  date: dateFilterToWire(filter.date),
})

export const workoutsFilterToWire = (
  filter: Public.FilterForWorkouts,
): Wire.FilterForWorkouts => ({
  ...workoutsFilterBaseToWire(filter),
  OR: filter.OR?.map(workoutsFilterBaseToWire),
  NOT: filter.NOT?.map(workoutsFilterBaseToWire),
  AND: filter.AND?.map(workoutsFilterBaseToWire),
})

/** Converts the filter of any sample query's options and keeps the rest. */
export const optionsToWire = <
  TOptions extends { filter?: Public.FilterForSamples },
>(
  options: TOptions,
): Omit<TOptions, 'filter'> & { filter?: Wire.FilterForSamples } => ({
  ...options,
  filter: options.filter && samplesFilterToWire(options.filter),
})

export const workoutOptionsToWire = <
  TOptions extends { filter?: Public.FilterForWorkouts },
>(
  options: TOptions,
): Omit<TOptions, 'filter'> & { filter?: Wire.FilterForWorkouts } => ({
  ...options,
  filter: options.filter && workoutsFilterToWire(options.filter),
})

export const activitySummaryFilterToWire = (
  filter: Public.ActivitySummaryQueryFilter,
): Wire.ActivitySummaryQueryFilter => ({
  ...filter,
  date: dateFilterToWire(filter.date),
})

// MARK: Samples to save

export const quantitySampleForSavingToWire = (
  sample: Public.QuantitySampleForSaving,
): Wire.QuantitySampleForSaving => ({
  ...sample,
  startDate: dateToWire(sample.startDate, 'startDate'),
  endDate: dateToWire(sample.endDate, 'endDate'),
  metadata: metadataToWire(sample.metadata),
})

const categorySampleForSavingToWire = (
  sample: Public.CategorySampleForSaving,
): Wire.CategorySampleForSaving => ({
  ...sample,
  start: dateToWire(sample.start, 'start'),
  end: dateToWire(sample.end, 'end'),
  metadata: metadataToWire(sample.metadata),
})

export const sampleForSavingToWire = (
  sample: Public.SampleForSaving,
): Wire.SampleForSaving =>
  'categoryType' in sample
    ? categorySampleForSavingToWire(sample)
    : quantitySampleForSavingToWire(sample)

export const locationForSavingToWire = (
  location: Public.LocationForSaving,
): Wire.LocationForSaving => ({
  ...location,
  date: dateToWire(location.date, 'location.date'),
})

// MARK: Samples

export const quantitySampleFromWire = (
  sample: Wire.QuantitySample,
): Public.QuantitySample => sampleFromWire(sample)

export const categorySampleFromWire = (
  sample: Wire.CategorySample,
): Public.CategorySample => sampleFromWire(sample)

export const correlationSampleFromWire = ({
  objects,
  ...sample
}: Wire.CorrelationSample): Public.CorrelationSample => ({
  ...sampleFromWire(sample),
  objects: objects.map((object) =>
    'categoryType' in object
      ? categorySampleFromWire(object)
      : quantitySampleFromWire(object),
  ),
})

export const electrocardiogramSampleFromWire = (
  sample: Wire.ElectrocardiogramSample,
): ElectrocardiogramSample => sampleFromWire(sample)

export const heartbeatSeriesSampleFromWire = (
  sample: Wire.HeartbeatSeriesSample,
): Public.HeartbeatSeriesSample => sampleFromWire(sample)

export const stateOfMindSampleFromWire = (
  sample: Wire.StateOfMindSample,
): Public.StateOfMindSample => sampleFromWire(sample)

export const medicationDoseEventFromWire = ({
  scheduledDate,
  ...sample
}: Wire.MedicationDoseEvent): Public.MedicationDoseEvent => ({
  ...sampleFromWire(sample),
  scheduledDate: optionalDateFromWire(scheduledDate),
})

// MARK: Anchored responses

export const quantitySamplesWithAnchorResponseFromWire = (
  response: Wire.QuantitySamplesWithAnchorResponse,
): Public.QuantitySamplesWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(quantitySampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const categorySamplesWithAnchorResponseFromWire = (
  response: Wire.CategorySamplesWithAnchorResponse,
): Public.CategorySamplesWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(categorySampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const correlationSamplesWithAnchorResponseFromWire = (
  response: Wire.QueryCorrelationSamplesWithAnchorResponse,
): Public.QueryCorrelationSamplesWithAnchorResponse => ({
  ...response,
  correlations: response.correlations.map(correlationSampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const electrocardiogramSamplesWithAnchorResponseFromWire = (
  response: Wire.ElectrocardiogramSamplesWithAnchorResponse,
): ElectrocardiogramSamplesWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(electrocardiogramSampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const heartbeatSeriesSamplesWithAnchorResponseFromWire = (
  response: Wire.HeartbeatSeriesSamplesWithAnchorResponse,
): Public.HeartbeatSeriesSamplesWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(heartbeatSeriesSampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const stateOfMindSamplesWithAnchorResponseFromWire = (
  response: Wire.StateOfMindSamplesWithAnchorResponse,
): Public.StateOfMindSamplesWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(stateOfMindSampleFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

export const medicationDoseEventsWithAnchorResponseFromWire = (
  response: Wire.MedicationDoseEventsWithAnchorResponse,
): Public.MedicationDoseEventsWithAnchorResponse => ({
  ...response,
  samples: response.samples.map(medicationDoseEventFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})

// MARK: Statistics

const statisticsDatesFromWire = (
  statistics: Pick<
    Wire.QueryStatisticsResponse,
    'mostRecentQuantityDateInterval' | 'startDate' | 'endDate'
  >,
) => ({
  mostRecentQuantityDateInterval: statistics.mostRecentQuantityDateInterval && {
    from: dateFromWire(statistics.mostRecentQuantityDateInterval.from),
    to: dateFromWire(statistics.mostRecentQuantityDateInterval.to),
  },
  startDate: optionalDateFromWire(statistics.startDate),
  endDate: optionalDateFromWire(statistics.endDate),
})

export const statisticsFromWire = (
  statistics: Wire.QueryStatisticsResponse,
): Public.QueryStatisticsResponse => ({
  ...statistics,
  ...statisticsDatesFromWire(statistics),
})

export const statisticsFromSingleSourceFromWire = (
  statistics: Wire.QueryStatisticsResponseFromSingleSource,
): Public.QueryStatisticsResponseFromSingleSource => ({
  ...statistics,
  ...statisticsDatesFromWire(statistics),
})

/** Converts each value of a `Record`. */
export const recordFromWire = <TWire, TPublic>(
  record: Record<string, TWire>,
  fromWire: (value: TWire) => TPublic,
): Record<string, TPublic> =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, fromWire(value)]),
  )

// MARK: Workouts

const workoutEventFromWire = (
  event: Wire.WorkoutEvent,
): Public.WorkoutEvent => ({
  ...event,
  startDate: dateFromWire(event.startDate),
  endDate: dateFromWire(event.endDate),
  metadata: optionalMetadataFromWire(event.metadata),
})

const workoutActivityFromWire = (
  activity: Wire.WorkoutActivity,
): Public.WorkoutActivity => ({
  ...activity,
  startDate: dateFromWire(activity.startDate),
  endDate: dateFromWire(activity.endDate),
})

const workoutSampleFromWire = ({
  events,
  activities,
  ...sample
}: Wire.WorkoutSample): Public.WorkoutSample => ({
  ...sampleFromWire(sample),
  events: events?.map(workoutEventFromWire),
  activities: activities?.map(workoutActivityFromWire),
})

const workoutRouteFromWire = (
  route: Wire.WorkoutRoute,
): Public.WorkoutRoute => ({
  ...route,
  locations: route.locations.map((location) => ({
    ...location,
    date: dateFromWire(location.date),
  })),
})

const createWorkoutPrototype = () =>
  extendPrototype(NativeWorkoutProxy.prototype, {
    getters: {
      startDate: dateFromWire,
      endDate: dateFromWire,
      metadata: (metadata: Wire.WorkoutSample['metadata']) =>
        optionalMetadataFromWire(metadata) ?? {},
      events: (events?: readonly Wire.WorkoutEvent[]) =>
        events?.map(workoutEventFromWire),
      activities: (activities?: readonly Wire.WorkoutActivity[]) =>
        activities?.map(workoutActivityFromWire),
    },
    // `async`, so that an invalid argument rejects instead of throwing
    methods: {
      toJSON: (native) => (key?: string) => workoutSampleFromWire(native(key)),
      saveWorkoutRoute:
        (native) => async (locations: readonly Public.LocationForSaving[]) =>
          native(locations.map(locationForSavingToWire)),
      getWorkoutRoutes: (native) => async () =>
        native().then((routes) => routes.map(workoutRouteFromWire)),
      getStatistic:
        (native) =>
        async (
          quantityType: Public.QuantityTypeIdentifier,
          unitOverride?: string,
        ) =>
          native(quantityType, unitOverride).then(
            (statistics) => statistics && statisticsFromWire(statistics),
          ),
      getAllStatistics: (native) => async () =>
        native().then((statistics) =>
          recordFromWire(statistics, statisticsFromWire),
        ),
    },
  })

let workoutPrototype: ReturnType<typeof createWorkoutPrototype> | undefined

/**
 * Returns the same native object, with a prototype whose members speak public
 * types. It can still be passed to native, e.g. as `filter.workout`.
 */
export const workoutFromWire = (
  workout: NativeWorkoutProxy,
): Public.WorkoutProxy => {
  // Lazily, so that importing this module doesn't need Nitro
  workoutPrototype ??= createWorkoutPrototype()
  return adoptPrototype(workout, workoutPrototype)
}

export const workoutSamplesWithAnchorResponseFromWire = (
  response: Wire.QueryWorkoutSamplesWithAnchorResponse,
): Public.QueryWorkoutSamplesWithAnchorResponse => ({
  ...response,
  workouts: response.workouts.map(workoutFromWire),
  deletedSamples: response.deletedSamples.map(deletedSampleFromWire),
})
