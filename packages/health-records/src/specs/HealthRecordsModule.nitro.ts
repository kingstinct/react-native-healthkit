import { type HybridObject, iOS } from 'nitro-core'
import type {
  AuthorizationRequestStatus,
  AuthorizationStatus,
} from '../types/Auth'
import type { UpdateFrequency } from '../types/Background'
import type { ClinicalTypeIdentifier } from '../types/ClinicalTypeIdentifier'
import type { OnChangeCallbackArgs } from '../types/Subscriptions'
import type {
  ClinicalRecord,
  ClinicalRecordsWithAnchorResponse,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from '../wire/types'

export * from '#nitro/HealthRecordsModule'

/**
 * Access to clinical health records (FHIR data) in HealthKit.
 *
 * @see {@link https://developer.apple.com/documentation/healthkit/accessing-health-records Apple Docs }
 */
@iOS({
  language: 'swift',
  implementation: { className: 'HealthRecordsModule' },
})
export declare class HealthRecordsModule extends HybridObject {
  constructor()

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1614180-ishealthdataavailable Apple Docs }
   */
  isHealthDataAvailable(): boolean

  /**
   * Whether the current device supports clinical records. Health Records are
   * only available in some regions.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/2994970-supportshealthrecords Apple Docs }
   */
  supportsHealthRecords(): boolean

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1614154-authorizationstatus Apple Docs }
   */
  authorizationStatusFor(type: ClinicalTypeIdentifier): AuthorizationStatus

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/2994346-getrequeststatusforauthorization Apple Docs }
   */
  getRequestStatusForAuthorization(
    toRead: readonly ClinicalTypeIdentifier[],
  ): Promise<AuthorizationRequestStatus>

  /**
   * Requests read access to the given clinical record types. Clinical records
   * are read-only, so there is nothing to share.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1614152-requestauthorization Apple Docs }
   */
  requestAuthorization(
    toRead: readonly ClinicalTypeIdentifier[],
  ): Promise<boolean>

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hksamplequery Apple Docs }
   */
  queryClinicalRecords(
    clinicalType: ClinicalTypeIdentifier,
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly ClinicalRecord[]>

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkanchoredobjectquery Apple Docs }
   */
  queryClinicalRecordsWithAnchor(
    clinicalType: ClinicalTypeIdentifier,
    options: QueryOptionsWithAnchor,
  ): Promise<ClinicalRecordsWithAnchorResponse>

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkobserverquery Apple Docs }
   */
  subscribeToObserverQuery(
    clinicalType: ClinicalTypeIdentifier,
    callback: (args: OnChangeCallbackArgs) => void,
  ): string

  unsubscribeQuery(queryId: string): boolean

  /**
   * Configure clinical record types whose observer queries are registered
   * natively at launch (AppDelegate.didFinishLaunchingWithOptions), so
   * background delivery survives app termination. Types and frequency are
   * persisted to UserDefaults.
   *
   * Requires the background-delivery entitlement (added by the config plugin
   * unless `background: false`). No AppDelegate change is needed; the package
   * registers the observers on UIApplicationDidFinishLaunchingNotification.
   */
  configureBackgroundTypes(
    typeIdentifiers: readonly ClinicalTypeIdentifier[],
    updateFrequency: UpdateFrequency,
  ): Promise<boolean>

  /**
   * Clear the persisted background configuration and stop its observer queries.
   */
  clearBackgroundTypes(): Promise<boolean>

  /**
   * Low-level HealthKit call. Prefer `configureBackgroundTypes`, which also
   * registers the observer query at launch; without that, HealthKit has nothing
   * to deliver to after the app is terminated.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1614175-enablebackgrounddelivery Apple Docs }
   */
  enableBackgroundDelivery(
    clinicalType: ClinicalTypeIdentifier,
    updateFrequency: UpdateFrequency,
  ): Promise<boolean>

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1614177-disablebackgrounddelivery Apple Docs }
   */
  disableBackgroundDelivery(
    clinicalType: ClinicalTypeIdentifier,
  ): Promise<boolean>
}
