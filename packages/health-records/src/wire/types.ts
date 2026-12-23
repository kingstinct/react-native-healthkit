import type {
  BaseSample,
  DateFilter,
  DeletedSample,
  PredicateWithMetadataKey,
  Without,
} from '@react-native-healthkit/core/wire'
import type * as Public from '../types'

// What crosses Nitro, see @react-native-healthkit/core/wire. Named like the
// public types, because nitrogen names the Swift structs after them.

export interface ClinicalRecord
  extends BaseSample,
    Without<Public.ClinicalRecord, keyof Public.BaseSample> {}

export interface ClinicalRecordsWithAnchorResponse
  extends Without<
    Public.ClinicalRecordsWithAnchorResponse,
    'records' | 'deletedRecords'
  > {
  readonly records: readonly ClinicalRecord[]
  readonly deletedRecords: readonly DeletedSample[]
}

export interface FilterForClinicalRecordsBase
  extends Without<Public.FilterForClinicalRecordsBase, 'metadata' | 'date'> {
  readonly metadata?: PredicateWithMetadataKey
  readonly date?: DateFilter
}

export interface FilterForClinicalRecords extends FilterForClinicalRecordsBase {
  OR?: FilterForClinicalRecordsBase[]
  NOT?: FilterForClinicalRecordsBase[]
  AND?: FilterForClinicalRecordsBase[]
}

export interface QueryOptionsWithAnchor
  extends Without<Public.QueryOptionsWithAnchor, 'filter'> {
  filter?: FilterForClinicalRecords
}

export interface QueryOptionsWithSortOrder
  extends Without<Public.QueryOptionsWithSortOrder, 'filter'> {
  filter?: FilterForClinicalRecords
}
