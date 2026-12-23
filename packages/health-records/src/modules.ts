// Installs Nitro. Must come before anything that imports nitro-core.
import 'react-native-nitro-modules'
import { extendInstance } from '@react-native-healthkit/core/wire'
import { HealthRecordsModule } from './specs/HealthRecordsModule.nitro'
import type {
  ClinicalRecord,
  ClinicalRecordsWithAnchorResponse,
  ClinicalTypeIdentifier,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from './types'
import {
  clinicalRecordFromWire,
  clinicalRecordsWithAnchorResponseFromWire,
  filterToWire,
} from './wire/convert'

// Overrides everything with a date or metadata; see @react-native-healthkit/core/wire
export const HealthRecords = extendInstance(new HealthRecordsModule(), {
  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hksamplequery Apple Docs }
   */
  queryClinicalRecords:
    (native) =>
    async (
      clinicalType: ClinicalTypeIdentifier,
      options: QueryOptionsWithSortOrder,
    ): Promise<readonly ClinicalRecord[]> =>
      native(clinicalType, {
        ...options,
        filter: filterToWire(options.filter),
      }).then((records) => records.map(clinicalRecordFromWire)),

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkanchoredobjectquery Apple Docs }
   */
  queryClinicalRecordsWithAnchor:
    (native) =>
    async (
      clinicalType: ClinicalTypeIdentifier,
      options: QueryOptionsWithAnchor,
    ): Promise<ClinicalRecordsWithAnchorResponse> =>
      native(clinicalType, {
        ...options,
        filter: filterToWire(options.filter),
      }).then(clinicalRecordsWithAnchorResponseFromWire),
})
