import { expect, test } from 'bun:test'
import type { FilterForClinicalRecords } from '../types'
import {
  clinicalRecordsWithAnchorResponseFromWire,
  filterToWire,
} from './convert'

const start = new Date('2026-12-23T10:00:00.123Z')
const milliseconds = start.getTime()

test('filters convert dates at every level', () => {
  const base = {
    date: { startDate: start },
    metadata: { withMetadataKey: 'k', value: start },
  }
  const wire = {
    date: { startDate: milliseconds },
    metadata: { withMetadataKey: 'k', dateValue: milliseconds },
  }
  const filter: FilterForClinicalRecords = {
    ...base,
    fhirResourceType: 'Condition',
    AND: [base],
    OR: [base],
    NOT: [base],
  }
  expect(filterToWire(filter)).toEqual({
    ...wire,
    fhirResourceType: 'Condition',
    AND: [wire],
    OR: [wire],
    NOT: [wire],
  })
  expect(filterToWire(undefined)).toBeUndefined()
})

test('responses have dates, and FHIR data stays as it is', () => {
  const record = {
    uuid: 'a',
    startDate: milliseconds,
    endDate: milliseconds,
    metadata: {},
    hasUndeterminedDuration: false,
    sampleType: {
      identifier: 'HKClinicalTypeIdentifierConditionRecord',
      allowsRecalibrationForEstimates: false,
      isMinimumDurationRestricted: false,
      isMaximumDurationRestricted: false,
    },
    sourceRevision: {
      source: { name: 'n', bundleIdentifier: 'b' },
      operatingSystemVersion: '26.0.0',
    },
    clinicalType: 'HKClinicalTypeIdentifierConditionRecord' as const,
    displayName: 'Condition',
    fhirResource: {
      resourceType: 'Condition',
      identifier: 'i',
      data: '{"recordedDate":"2026-12-23"}',
      fhirVersion: {
        release: 'R4' as const,
        majorVersion: 4,
        minorVersion: 0,
        patchVersion: 1,
        stringRepresentation: '4.0.1',
      },
    },
  }
  expect(
    clinicalRecordsWithAnchorResponseFromWire({
      records: [record],
      deletedRecords: [{ uuid: 'd', metadata: {} }],
      newAnchor: 'next',
    }),
  ).toEqual({
    records: [{ ...record, startDate: start, endDate: start }],
    deletedRecords: [{ uuid: 'd', metadata: {} }],
    newAnchor: 'next',
  })
})
