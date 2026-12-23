import type {
  AnyMetadata,
  BaseObject,
  BaseSample,
  DeletedSample,
  SampleType,
} from '@react-native-healthkit/core'
import type {
  KnownObjectMetadata,
  KnownSampleMetadata,
} from '../generated/healthkit.generated'
import type {
  CategoryTypeIdentifier,
  CategoryTypeIdentifierWriteable,
} from './CategoryTypeIdentifier'
import type { CharacteristicTypeIdentifier } from './Characteristics'
import type {
  ActivitySummaryTypeIdentifier,
  AudiogramTypeIdentifier,
  ElectrocardiogramTypeIdentifier,
  HeartbeatSeriesTypeIdentifier,
  HKVisionPrescriptionTypeIdentifier,
  StateOfMindTypeIdentifier,
  UserAnnotatedMedicationTypeIdentifier,
  WorkoutRouteTypeIdentifier,
  WorkoutTypeIdentifier,
} from './Constants'
import type { CorrelationTypeIdentifier } from './CorrelationType'
import type {
  QuantityTypeIdentifier,
  QuantityTypeIdentifierWriteable,
} from './QuantityTypeIdentifier'

export type { BaseObject, BaseSample, DeletedSample, SampleType }

export type ObjectTypeIdentifier =
  | CharacteristicTypeIdentifier
  | SampleTypeIdentifier
  | typeof ActivitySummaryTypeIdentifier

export type PerObjectTypeIdentifier =
  | typeof HKVisionPrescriptionTypeIdentifier
  | typeof UserAnnotatedMedicationTypeIdentifier

export type SampleTypeIdentifier =
  | CategoryTypeIdentifier
  | CorrelationTypeIdentifier
  | QuantityTypeIdentifier
  | typeof StateOfMindTypeIdentifier
  | typeof AudiogramTypeIdentifier
  | typeof HeartbeatSeriesTypeIdentifier
  | typeof WorkoutRouteTypeIdentifier
  | typeof WorkoutTypeIdentifier
  | typeof ElectrocardiogramTypeIdentifier

export type SampleTypeIdentifierWriteable =
  | CategoryTypeIdentifierWriteable
  | CorrelationTypeIdentifier
  | QuantityTypeIdentifierWriteable
  | typeof StateOfMindTypeIdentifier
  | typeof AudiogramTypeIdentifier
  | typeof HeartbeatSeriesTypeIdentifier
  | typeof WorkoutRouteTypeIdentifier
  | typeof WorkoutTypeIdentifier

export type MetadataWithUnknown<T extends object> = AnyMetadata & T
export type GenericMetadata = AnyMetadata & KnownObjectMetadata
export type WithTypedMetadata<T, TMetadata extends object> = Omit<
  T,
  'metadata'
> & {
  readonly metadata: AnyMetadata & TMetadata
}
export type WithOptionalTypedMetadata<T, TMetadata extends object> = Omit<
  T,
  'metadata'
> & {
  readonly metadata?: AnyMetadata & TMetadata
}
export type BaseObjectTyped<TMetadata extends object = KnownObjectMetadata> =
  WithTypedMetadata<BaseObject, TMetadata>
export type BaseSampleTyped<TMetadata extends object = KnownSampleMetadata> =
  WithTypedMetadata<BaseSample, TMetadata>
