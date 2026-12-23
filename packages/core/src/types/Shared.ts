import type { Device } from './Device'
import type { SourceRevision } from './Source'

/** A single value inside untyped HealthKit metadata. */
export type MetadataValue =
  | string
  | number
  | boolean
  | bigint
  | null
  | MetadataValue[]
  | { [key: string]: MetadataValue }

/** Untyped HealthKit metadata. */
export type AnyMetadata = Record<string, MetadataValue>

export interface DeletedSample {
  readonly uuid: string
  readonly metadata?: AnyMetadata
}

export interface SampleType {
  readonly identifier: string
  readonly allowsRecalibrationForEstimates: boolean
  readonly isMinimumDurationRestricted: boolean
  readonly isMaximumDurationRestricted: boolean
}

/**
 * @see {@link https://developer.apple.com/documentation/healthkit/hkobject Apple Docs }
 */
export interface BaseObject {
  readonly uuid: string
  readonly sourceRevision: SourceRevision
  readonly device?: Device
  readonly metadata: AnyMetadata
}

/**
 * @see {@link https://developer.apple.com/documentation/healthkit/hksample Apple Docs }
 */
export interface BaseSample extends BaseObject {
  readonly sampleType: SampleType
  readonly startDate: Date
  readonly endDate: Date
  readonly hasUndeterminedDuration: boolean
}
