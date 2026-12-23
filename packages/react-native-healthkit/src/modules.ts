// Installs Nitro. Must come before anything that imports nitro-core.
import 'react-native-nitro-modules'
import type { AnyMetadata } from '@react-native-healthkit/core'
import {
  dateFromWire,
  dateToWire,
  extendInstance,
  metadataToWire,
  optionalDateFromWire,
} from '@react-native-healthkit/core/wire'
import type { HybridObject } from 'nitro-core'
import { CategoryTypeModule } from './specs/CategoryTypeModule.nitro'
import { CharacteristicTypeModule } from './specs/CharacteristicTypeModule.nitro'
import { CoreModule } from './specs/CoreModule.nitro'
import { CorrelationTypeModule } from './specs/CorrelationTypeModule.nitro'
import { ElectrocardiogramModule } from './specs/ElectrocardiogramModule.nitro'
import { HeartbeatSeriesModule } from './specs/HeartbeatSeriesModule.nitro'
import { MedicationModule } from './specs/MedicationModule.nitro'
import { QuantityTypeModule } from './specs/QuantityTypeModule.nitro'
import { StateOfMindModule } from './specs/StateOfMindModule.nitro'
import { WorkoutsModule } from './specs/WorkoutsModule.nitro'
import type * as Public from './types'
import type {
  ECGQueryOptionsWithAnchor,
  ECGQueryOptionsWithSortOrder,
  ElectrocardiogramSample,
  ElectrocardiogramSamplesWithAnchorResponse,
} from './types/ElectrocardiogramSample'
import type { InterfaceAssertion } from './types/InterfaceVerification'
import type {
  CategoryTypeModuleTyped,
  QuantityTypeModuleTyped,
} from './types/TypedModules'
import * as convert from './wire/convert'

// The only place where wire values (epoch milliseconds, JSON metadata) become
// the public types and back. Every method that takes or returns a date or
// metadata has an override here; the others are the native ones. The overrides
// are `async`, so that an invalid argument rejects instead of throwing.

export const Core = extendInstance(new CoreModule(), {
  querySources:
    (native) =>
    async (
      identifier: Public.SampleTypeIdentifier,
      filter?: Public.FilterForSamples,
    ) =>
      native(identifier, filter && convert.samplesFilterToWire(filter)),

  /**
   * Reports, for each of the given object types, the earliest date from which the app is
   * authorized to read samples when the user has granted only limited access.
   *
   * A type is only present in the result when the user has imposed a lower time bound on
   * the app's read access for it - types without such a bound are omitted. Use it to clamp
   * the `startDate` of a query filter so you don't request data you can't read.
   *
   * Requires iOS 27. On earlier versions there is no limited-access lower bound, so this
   * resolves to an empty object. It also resolves to an empty object - and logs a warning -
   * when running on iOS 27 in an app built with an SDK older than iOS 27, since the
   * underlying API cannot be called from such a binary.
   *
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/earliestauthorizedsampledate(for:) Apple Docs }
   */
  getEarliestAuthorizedSampleDates:
    (native) =>
    async (objectTypeIdentifiers: readonly Public.ObjectTypeIdentifier[]) =>
      native(objectTypeIdentifiers).then((dates) =>
        convert.recordFromWire(dates, dateFromWire),
      ),

  deleteObjects:
    (native) =>
    async (
      objectTypeIdentifier: Public.SampleTypeIdentifierWriteable,
      filter: Public.FilterForSamples,
    ) =>
      native(objectTypeIdentifier, convert.samplesFilterToWire(filter)),

  /**
   * Queries activity summary objects from HealthKit.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkactivitysummaryquery Apple Docs HKActivitySummaryQuery}
   */
  queryActivitySummary:
    (native) => async (filter?: Public.ActivitySummaryQueryFilter) =>
      native(filter && convert.activitySummaryFilterToWire(filter)),
})

export const Medication = extendInstance(new MedicationModule(), {
  queryMedicationEvents:
    (native) => async (options: Public.QueryOptionsWithSortOrder) =>
      native(convert.optionsToWire(options)).then(
        (events): readonly Public.MedicationDoseEvent[] =>
          events.map(convert.medicationDoseEventFromWire),
      ),

  queryMedicationEventsWithAnchor:
    (native) => async (options: Public.QueryOptionsWithAnchor) =>
      native(convert.optionsToWire(options)).then(
        convert.medicationDoseEventsWithAnchorResponseFromWire,
      ),
})

export const Workouts = extendInstance(new WorkoutsModule(), {
  saveWorkoutSample:
    (native) =>
    async (
      workoutActivityType: Public.WorkoutActivityType,
      quantities: readonly Public.QuantitySampleForSaving[],
      startDate: Date,
      endDate: Date,
      totals?: Public.WorkoutTotals,
      metadata?: AnyMetadata,
    ) =>
      native(
        workoutActivityType,
        quantities.map(convert.quantitySampleForSavingToWire),
        dateToWire(startDate, 'startDate'),
        dateToWire(endDate, 'endDate'),
        totals,
        metadataToWire(metadata),
      ).then(convert.workoutFromWire),

  queryWorkoutSamplesWithAnchor:
    (native) => async (options: Public.WorkoutQueryOptionsWithAnchor) =>
      native(convert.workoutOptionsToWire(options)).then(
        convert.workoutSamplesWithAnchorResponseFromWire,
      ),

  queryWorkoutSamples:
    (native) => async (options: Public.WorkoutQueryOptions) =>
      native(convert.workoutOptionsToWire(options)).then((workouts) =>
        workouts.map(convert.workoutFromWire),
      ),
})

export const Characteristics = extendInstance(new CharacteristicTypeModule(), {
  getDateOfBirth: (native) => () => optionalDateFromWire(native()),
  getDateOfBirthAsync: (native) => async () =>
    native().then(optionalDateFromWire),
})

const quantityTypes = extendInstance(new QuantityTypeModule(), {
  saveQuantitySample:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifierWriteable,
      unit: string,
      value: number,
      start: Date,
      end: Date,
      metadata?: AnyMetadata,
    ) =>
      native(
        identifier,
        unit,
        value,
        dateToWire(start, 'start'),
        dateToWire(end, 'end'),
        metadataToWire(metadata),
      ).then((sample) => sample && convert.quantitySampleFromWire(sample)),

  queryQuantitySamples:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      options: Public.QueryOptionsWithSortOrderAndStringUnit,
    ) =>
      native(identifier, convert.optionsToWire(options)).then(
        (samples): readonly Public.QuantitySample[] =>
          samples.map(convert.quantitySampleFromWire),
      ),

  queryStatisticsForQuantity:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      statistics: readonly Public.StatisticsOptions[],
      options?: Public.StatisticsQueryOptionsWithStringUnit,
    ) =>
      native(
        identifier,
        statistics,
        options && convert.optionsToWire(options),
      ).then(convert.statisticsFromWire),

  queryStatisticsCollectionForQuantity:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      statistics: readonly Public.StatisticsOptions[],
      anchorDate: Date,
      intervalComponents: Public.IntervalComponents,
      options?: Public.StatisticsQueryOptionsWithStringUnit,
    ) =>
      native(
        identifier,
        statistics,
        dateToWire(anchorDate, 'anchorDate'),
        intervalComponents,
        options && convert.optionsToWire(options),
      ).then((responses): readonly Public.QueryStatisticsResponse[] =>
        responses.map(convert.statisticsFromWire),
      ),

  queryStatisticsForQuantitySeparateBySource:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      statistics: readonly Public.StatisticsOptions[],
      options?: Public.StatisticsQueryOptionsWithStringUnit,
    ) =>
      native(
        identifier,
        statistics,
        options && convert.optionsToWire(options),
      ).then((responses) =>
        responses.map(convert.statisticsFromSingleSourceFromWire),
      ),

  queryStatisticsCollectionForQuantitySeparateBySource:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      statistics: readonly Public.StatisticsOptions[],
      anchorDate: Date,
      intervalComponents: Public.IntervalComponents,
      options?: Public.StatisticsQueryOptionsWithStringUnit,
    ) =>
      native(
        identifier,
        statistics,
        dateToWire(anchorDate, 'anchorDate'),
        intervalComponents,
        options && convert.optionsToWire(options),
      ).then(
        (
          responses,
        ): readonly Public.QueryStatisticsResponseFromSingleSource[] =>
          responses.map(convert.statisticsFromSingleSourceFromWire),
      ),

  queryQuantitySamplesWithAnchor:
    (native) =>
    async (
      identifier: Public.QuantityTypeIdentifier,
      options: Public.QueryOptionsWithAnchorAndStringUnit,
    ) =>
      native(identifier, convert.optionsToWire(options)).then(
        convert.quantitySamplesWithAnchorResponseFromWire,
      ),
})

// Fails to compile if the typed overlay and the module have different methods
// or parameter counts
const _quantityTypesVerification: InterfaceAssertion<
  typeof quantityTypes,
  QuantityTypeModuleTyped,
  keyof HybridObject
> = true

export const QuantityTypes = quantityTypes as QuantityTypeModuleTyped

const categoryTypes = extendInstance(new CategoryTypeModule(), {
  saveCategorySample:
    (native) =>
    async (
      identifier: Public.CategoryTypeIdentifierWriteable,
      value: Public.CategoryValueForIdentifier,
      startDate: Date,
      endDate: Date,
      metadata?: AnyMetadata,
    ) =>
      native(
        identifier,
        value,
        dateToWire(startDate, 'startDate'),
        dateToWire(endDate, 'endDate'),
        metadataToWire(metadata),
      ).then((sample) => sample && convert.categorySampleFromWire(sample)),

  queryCategorySamples:
    (native) =>
    async (
      identifier: Public.CategoryTypeIdentifier,
      options: Public.QueryOptionsWithSortOrder,
    ) =>
      native(identifier, convert.optionsToWire(options)).then(
        (samples): readonly Public.CategorySample[] =>
          samples.map(convert.categorySampleFromWire),
      ),

  queryCategorySamplesWithAnchor:
    (native) =>
    async (
      identifier: Public.CategoryTypeIdentifier,
      options: Public.QueryOptionsWithAnchor,
    ) =>
      native(identifier, convert.optionsToWire(options)).then(
        convert.categorySamplesWithAnchorResponseFromWire,
      ),
})

const _categoryTypesVerification: InterfaceAssertion<
  typeof categoryTypes,
  CategoryTypeModuleTyped,
  keyof HybridObject
> = true

export const CategoryTypes = categoryTypes as CategoryTypeModuleTyped

export const CorrelationTypes = extendInstance(new CorrelationTypeModule(), {
  saveCorrelationSample:
    (native) =>
    async (
      typeIdentifier: Public.CorrelationTypeIdentifier,
      samples: Public.SampleForSaving[],
      start: Date,
      end: Date,
      metadata?: AnyMetadata,
    ) =>
      native(
        typeIdentifier,
        samples.map(convert.sampleForSavingToWire),
        dateToWire(start, 'start'),
        dateToWire(end, 'end'),
        metadataToWire(metadata),
      ).then((sample) => sample && convert.correlationSampleFromWire(sample)),

  queryCorrelationSamples:
    (native) =>
    async (
      typeIdentifier: Public.CorrelationTypeIdentifier,
      options: Public.QueryOptionsWithSortOrder,
    ) =>
      native(typeIdentifier, convert.optionsToWire(options)).then(
        (samples): readonly Public.CorrelationSample[] =>
          samples.map(convert.correlationSampleFromWire),
      ),

  queryCorrelationSamplesWithAnchor:
    (native) =>
    async (
      typeIdentifier: Public.CorrelationTypeIdentifier,
      options: Public.QueryOptionsWithAnchor,
    ) =>
      native(typeIdentifier, convert.optionsToWire(options)).then(
        convert.correlationSamplesWithAnchorResponseFromWire,
      ),
})

export const Electrocardiograms = extendInstance(
  new ElectrocardiogramModule(),
  {
    queryElectrocardiogramSamples:
      (native) => async (options: ECGQueryOptionsWithSortOrder) =>
        native(convert.optionsToWire(options)).then(
          (samples): readonly ElectrocardiogramSample[] =>
            samples.map(convert.electrocardiogramSampleFromWire),
        ),

    queryElectrocardiogramSamplesWithAnchor:
      (native) =>
      async (
        options: ECGQueryOptionsWithAnchor,
      ): Promise<ElectrocardiogramSamplesWithAnchorResponse> =>
        native(convert.optionsToWire(options)).then(
          convert.electrocardiogramSamplesWithAnchorResponseFromWire,
        ),
  },
)

export const HeartbeatSeries = extendInstance(new HeartbeatSeriesModule(), {
  queryHeartbeatSeriesSamples:
    (native) => async (options: Public.QueryOptionsWithSortOrder) =>
      native(convert.optionsToWire(options)).then(
        (samples): readonly Public.HeartbeatSeriesSample[] =>
          samples.map(convert.heartbeatSeriesSampleFromWire),
      ),

  queryHeartbeatSeriesSamplesWithAnchor:
    (native) => async (options: Public.QueryOptionsWithAnchor) =>
      native(convert.optionsToWire(options)).then(
        convert.heartbeatSeriesSamplesWithAnchorResponseFromWire,
      ),
})

export const StateOfMind = extendInstance(new StateOfMindModule(), {
  queryStateOfMindSamples:
    (native) => async (options: Public.QueryOptionsWithSortOrder) =>
      native(convert.optionsToWire(options)).then(
        (samples): readonly Public.StateOfMindSample[] =>
          samples.map(convert.stateOfMindSampleFromWire),
      ),

  queryStateOfMindSamplesWithAnchor:
    (native) => async (options: Public.QueryOptionsWithAnchor) =>
      native(convert.optionsToWire(options)).then(
        convert.stateOfMindSamplesWithAnchorResponseFromWire,
      ),

  saveStateOfMindSample:
    (native) =>
    async (
      date: Date,
      kind: Public.StateOfMindKind,
      valence: number,
      labels: readonly Public.StateOfMindLabel[],
      associations: readonly Public.StateOfMindAssociation[],
      metadata?: AnyMetadata,
    ) =>
      native(
        dateToWire(date, 'date'),
        kind,
        valence,
        labels,
        associations,
        metadataToWire(metadata),
      ).then((sample) => sample && convert.stateOfMindSampleFromWire(sample)),
})
