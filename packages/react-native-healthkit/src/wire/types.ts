import type {
  AnyJSON,
  BaseSample,
  DateFilter,
  DeletedSample,
  EpochMilliseconds,
  PredicateWithMetadataKey,
  Without,
} from '@react-native-healthkit/core/wire'
import type { SourceProxy } from '../specs/SourceProxy.nitro'
import type { WorkoutProxy } from '../specs/WorkoutProxy.nitro'
import type * as Public from '../types'
import type {
  ECGQueryOptionsWithAnchor as PublicECGQueryOptionsWithAnchor,
  ECGQueryOptionsWithSortOrder as PublicECGQueryOptionsWithSortOrder,
  ElectrocardiogramSample as PublicElectrocardiogramSample,
  ElectrocardiogramSamplesWithAnchorResponse as PublicElectrocardiogramSamplesWithAnchorResponse,
} from '../types/ElectrocardiogramSample'

// What crosses Nitro, see @react-native-healthkit/core/wire. Named like the
// public types, because nitrogen names the Swift structs after them. Each type
// is derived with `Without`, so new fields reach the wire without being repeated
// here; nitrogen rejects a `Date` that was forgotten.

type SamplesWithAnchorKeys = 'samples' | 'deletedSamples'

// MARK: Filters and options

export interface FilterForSamplesBase
  extends Without<
    Public.FilterForSamplesBase,
    'metadata' | 'date' | 'workout' | 'sources'
  > {
  readonly metadata?: PredicateWithMetadataKey
  readonly date?: DateFilter
  readonly workout?: WorkoutProxy
  sources?: SourceProxy[]
}

export interface FilterForSamples extends FilterForSamplesBase {
  OR?: FilterForSamplesBase[]
  NOT?: FilterForSamplesBase[]
  AND?: FilterForSamplesBase[]
}

export interface FilterForWorkoutsBase
  extends Without<
    Public.FilterForWorkoutsBase,
    'metadata' | 'date' | 'sources'
  > {
  readonly metadata?: PredicateWithMetadataKey
  readonly date?: DateFilter
  sources?: SourceProxy[]
}

export interface FilterForWorkouts extends FilterForWorkoutsBase {
  OR?: FilterForWorkoutsBase[]
  NOT?: FilterForWorkoutsBase[]
  AND?: FilterForWorkoutsBase[]
}

export interface ActivitySummaryQueryFilter
  extends Without<Public.ActivitySummaryQueryFilter, 'date'> {
  readonly date?: DateFilter
}

export interface QueryOptionsWithAnchor
  extends Without<Public.QueryOptionsWithAnchor, 'filter'> {
  filter?: FilterForSamples
}

export interface QueryOptionsWithSortOrder
  extends Without<Public.QueryOptionsWithSortOrder, 'filter'> {
  filter?: FilterForSamples
}

export interface QueryOptionsWithAnchorAndStringUnit
  extends Without<Public.QueryOptionsWithAnchorAndStringUnit, 'filter'> {
  filter?: FilterForSamples
}

export interface QueryOptionsWithSortOrderAndStringUnit
  extends Without<Public.QueryOptionsWithSortOrderAndStringUnit, 'filter'> {
  filter?: FilterForSamples
}

export interface StatisticsQueryOptionsWithStringUnit
  extends Without<Public.StatisticsQueryOptionsWithStringUnit, 'filter'> {
  filter?: FilterForSamples
}

export interface ECGQueryOptionsWithAnchor
  extends Without<PublicECGQueryOptionsWithAnchor, 'filter'> {
  filter?: FilterForSamples
}

export interface ECGQueryOptionsWithSortOrder
  extends Without<PublicECGQueryOptionsWithSortOrder, 'filter'> {
  filter?: FilterForSamples
}

export interface WorkoutQueryOptions
  extends Without<Public.WorkoutQueryOptions, 'filter'> {
  filter?: FilterForWorkouts
}

export interface WorkoutQueryOptionsWithAnchor
  extends Without<Public.WorkoutQueryOptionsWithAnchor, 'filter'> {
  filter?: FilterForWorkouts
}

// MARK: Quantity samples

export interface QuantitySample
  extends BaseSample,
    Without<Public.QuantitySample, keyof Public.BaseSample> {}

export interface QuantitySampleForSaving
  extends Without<
    Public.QuantitySampleForSaving,
    'startDate' | 'endDate' | 'metadata'
  > {
  readonly startDate: EpochMilliseconds
  readonly endDate: EpochMilliseconds
  readonly metadata: AnyJSON
}

export interface QuantitySamplesWithAnchorResponse
  extends Without<
    Public.QuantitySamplesWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly QuantitySample[]
  readonly deletedSamples: readonly DeletedSample[]
}

export interface QuantityDateInterval {
  readonly from: EpochMilliseconds
  readonly to: EpochMilliseconds
}

export interface QueryStatisticsResponse
  extends Without<
    Public.QueryStatisticsResponse,
    'mostRecentQuantityDateInterval' | 'startDate' | 'endDate'
  > {
  readonly mostRecentQuantityDateInterval?: QuantityDateInterval
  readonly startDate?: EpochMilliseconds
  readonly endDate?: EpochMilliseconds
}

export interface QueryStatisticsResponseFromSingleSource
  extends Without<
    Public.QueryStatisticsResponseFromSingleSource,
    'mostRecentQuantityDateInterval' | 'startDate' | 'endDate'
  > {
  readonly mostRecentQuantityDateInterval?: QuantityDateInterval
  readonly startDate?: EpochMilliseconds
  readonly endDate?: EpochMilliseconds
}

// MARK: Category samples

export interface CategorySample
  extends BaseSample,
    Without<Public.CategorySample, keyof Public.BaseSample> {}

export interface CategorySampleForSaving
  extends Without<
    Public.CategorySampleForSaving,
    'start' | 'end' | 'metadata'
  > {
  readonly start: EpochMilliseconds
  readonly end: EpochMilliseconds
  readonly metadata: AnyJSON
}

export interface CategorySamplesWithAnchorResponse
  extends Without<
    Public.CategorySamplesWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly CategorySample[]
  readonly deletedSamples: readonly DeletedSample[]
}

// MARK: Correlation samples

type CorrelationObject = CategorySample | QuantitySample

export interface CorrelationSample
  extends BaseSample,
    Without<Public.CorrelationSample, keyof Public.BaseSample | 'objects'> {
  readonly objects: readonly CorrelationObject[]
}

export type SampleForSaving = CategorySampleForSaving | QuantitySampleForSaving

export interface QueryCorrelationSamplesWithAnchorResponse
  extends Without<
    Public.QueryCorrelationSamplesWithAnchorResponse,
    'correlations' | 'deletedSamples'
  > {
  readonly correlations: readonly CorrelationSample[]
  readonly deletedSamples: readonly DeletedSample[]
}

// MARK: Other samples

export interface ElectrocardiogramSample
  extends BaseSample,
    Without<PublicElectrocardiogramSample, keyof Public.BaseSample> {}

export interface ElectrocardiogramSamplesWithAnchorResponse
  extends Without<
    PublicElectrocardiogramSamplesWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly ElectrocardiogramSample[]
  readonly deletedSamples: readonly DeletedSample[]
}

export interface HeartbeatSeriesSample
  extends BaseSample,
    Without<Public.HeartbeatSeriesSample, keyof Public.BaseSample> {}

export interface HeartbeatSeriesSamplesWithAnchorResponse
  extends Without<
    Public.HeartbeatSeriesSamplesWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly HeartbeatSeriesSample[]
  readonly deletedSamples: readonly DeletedSample[]
}

export interface StateOfMindSample
  extends BaseSample,
    Without<Public.StateOfMindSample, keyof Public.BaseSample> {}

export interface StateOfMindSamplesWithAnchorResponse
  extends Without<
    Public.StateOfMindSamplesWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly StateOfMindSample[]
  readonly deletedSamples: readonly DeletedSample[]
}

export interface MedicationDoseEvent
  extends BaseSample,
    Without<
      Public.MedicationDoseEvent,
      keyof Public.BaseSample | 'scheduledDate'
    > {
  readonly scheduledDate?: EpochMilliseconds
}

export interface MedicationDoseEventsWithAnchorResponse
  extends Without<
    Public.MedicationDoseEventsWithAnchorResponse,
    SamplesWithAnchorKeys
  > {
  readonly samples: readonly MedicationDoseEvent[]
  readonly deletedSamples: readonly DeletedSample[]
}

// MARK: Workouts

export interface WorkoutEvent
  extends Without<Public.WorkoutEvent, 'startDate' | 'endDate' | 'metadata'> {
  readonly startDate: EpochMilliseconds
  readonly endDate: EpochMilliseconds
  readonly metadata: AnyJSON
}

export interface WorkoutActivity
  extends Without<Public.WorkoutActivity, 'startDate' | 'endDate'> {
  readonly startDate: EpochMilliseconds
  readonly endDate: EpochMilliseconds
}

export interface WorkoutSample
  extends BaseSample,
    Without<
      Public.WorkoutSample,
      keyof Public.BaseSample | 'events' | 'activities'
    > {
  readonly events?: readonly WorkoutEvent[]
  readonly activities?: readonly WorkoutActivity[]
}

export interface QueryWorkoutSamplesWithAnchorResponse
  extends Without<
    Public.QueryWorkoutSamplesWithAnchorResponse,
    'workouts' | 'deletedSamples'
  > {
  readonly workouts: readonly WorkoutProxy[]
  readonly deletedSamples: readonly DeletedSample[]
}

export interface WorkoutRouteLocation
  extends Without<Public.WorkoutRouteLocation, 'date'> {
  readonly date: EpochMilliseconds
}

export interface WorkoutRoute
  extends Without<Public.WorkoutRoute, 'locations'> {
  readonly locations: readonly WorkoutRouteLocation[]
}

export interface LocationForSaving
  extends Without<Public.LocationForSaving, 'date'> {
  readonly date: EpochMilliseconds
}
