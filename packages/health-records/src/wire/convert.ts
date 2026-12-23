import {
  dateFilterToWire,
  deletedSampleFromWire,
  metadataPredicateToWire,
  sampleFromWire,
} from '@react-native-healthkit/core/wire'
import type * as Public from '../types'
import type * as Wire from './types'

const filterBaseToWire = (
  filter: Public.FilterForClinicalRecordsBase,
): Wire.FilterForClinicalRecordsBase => ({
  ...filter,
  metadata: metadataPredicateToWire(filter.metadata),
  date: dateFilterToWire(filter.date),
})

export const filterToWire = (
  filter: Public.FilterForClinicalRecords | undefined,
): Wire.FilterForClinicalRecords | undefined =>
  filter && {
    ...filterBaseToWire(filter),
    OR: filter.OR?.map(filterBaseToWire),
    NOT: filter.NOT?.map(filterBaseToWire),
    AND: filter.AND?.map(filterBaseToWire),
  }

export const clinicalRecordFromWire = (
  record: Wire.ClinicalRecord,
): Public.ClinicalRecord => sampleFromWire(record)

export const clinicalRecordsWithAnchorResponseFromWire = (
  response: Wire.ClinicalRecordsWithAnchorResponse,
): Public.ClinicalRecordsWithAnchorResponse => ({
  ...response,
  records: response.records.map(clinicalRecordFromWire),
  deletedRecords: response.deletedRecords.map(deletedSampleFromWire),
})
