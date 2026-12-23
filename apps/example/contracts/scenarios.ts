import {
  CategoryValueEnvironmentalAudioExposureEvent,
  CategoryValueMenstrualFlow,
  deleteObjects,
  queryCategorySamples,
  queryCompactSamples,
  queryCompactSamplesWithAnchor,
  queryQuantitySamples,
  queryWorkoutSamples,
  saveCategorySample,
  saveQuantitySample,
  saveWorkoutSample,
  WorkoutActivityType,
} from '@kingstinct/react-native-healthkit'
import { BloodGlucoseMealTime } from '@kingstinct/react-native-healthkit/types/MetadataEnums'
import {
  assertCategorySampleContract,
  assertQuantitySampleContract,
  assertWorkoutSampleContract,
} from '@/contracts'
import { healthRecordsScenario } from '@/contracts/healthRecordsScenario'

export type ContractScenarioId =
  | 'quantity-roundtrip'
  | 'category-roundtrip'
  | 'environmental-audio-exposure-roundtrip'
  | 'workout-roundtrip'
  | 'health-records-smoke'

export type {
  ContractScenario,
  ContractScenarioResult,
  ScenarioRunOptions,
} from './scenarioResult'
export { failure, success } from './scenarioResult'

import {
  type ContractScenario,
  type ContractScenarioResult,
  failure,
  success,
} from './scenarioResult'

async function cleanupSample(identifier: string, uuid: string) {
  try {
    await deleteObjects(identifier as never, {
      uuids: [uuid],
    })
  } catch (error) {
    console.warn(`Failed to delete sample ${identifier}/${uuid}:`, error)
  }
}

const quantityScenario: ContractScenario = {
  id: 'quantity-roundtrip',
  title: 'Quantity Round-trip',
  run: async () => {
    const start = new Date(Date.now() - 60_000)
    const end = new Date()

    try {
      const saved = await saveQuantitySample(
        'HKQuantityTypeIdentifierBloodGlucose',
        'mg/dL',
        94,
        start,
        end,
        {
          HKBloodGlucoseMealTime: BloodGlucoseMealTime.preprandial,
          HKWasUserEntered: true,
        },
      )

      if (!saved) {
        throw new Error('saveQuantitySample returned undefined')
      }

      assertQuantitySampleContract(
        'HKQuantityTypeIdentifierBloodGlucose',
        saved,
      )

      const queried = await queryQuantitySamples(
        'HKQuantityTypeIdentifierBloodGlucose',
        {
          limit: 1,
          unit: 'mg/dL',
          filter: {
            uuids: [saved.uuid],
          },
        },
      )

      const roundTripped = queried[0]
      if (!roundTripped) {
        throw new Error('queryQuantitySamples returned no matching sample')
      }

      const [compact] = await queryCompactSamples(
        'HKQuantityTypeIdentifierBloodGlucose',
        {
          limit: 1,
          unit: 'mg/dL',
          filter: { uuids: [saved.uuid] },
          fields: { source: true },
        },
      )
      if (
        !compact ||
        compact.uuid !== saved.uuid ||
        compact.value !== roundTripped.quantity ||
        compact.startDate.getTime() !== roundTripped.startDate.getTime() ||
        compact.source?.bundleIdentifier !==
          roundTripped.sourceRevision.source.bundleIdentifier ||
        compact.device !== undefined ||
        compact.metadata !== undefined
      ) {
        throw new Error('Unexpected compact quantity projection')
      }

      assertQuantitySampleContract(
        'HKQuantityTypeIdentifierBloodGlucose',
        roundTripped,
      )

      if (
        roundTripped.metadata.HKBloodGlucoseMealTime !==
        BloodGlucoseMealTime.preprandial
      ) {
        throw new Error('Expected HKBloodGlucoseMealTime to survive round-trip')
      }

      await cleanupSample('HKQuantityTypeIdentifierBloodGlucose', saved.uuid)

      return success(
        quantityScenario.id,
        quantityScenario.title,
        roundTripped,
        ['saveQuantitySample', 'queryQuantitySamples'],
      )
    } catch (error) {
      return failure(quantityScenario.id, quantityScenario.title, error)
    }
  },
}

const categoryScenario: ContractScenario = {
  id: 'category-roundtrip',
  title: 'Category Round-trip',
  run: async () => {
    const start = new Date(Date.now() - 60_000)
    const end = new Date()

    try {
      const saved = await saveCategorySample(
        'HKCategoryTypeIdentifierMenstrualFlow',
        CategoryValueMenstrualFlow.light,
        start,
        end,
        {
          HKMenstrualCycleStart: true,
          HKWasUserEntered: true,
        },
      )

      if (!saved) {
        throw new Error('saveCategorySample returned undefined')
      }

      assertCategorySampleContract(
        'HKCategoryTypeIdentifierMenstrualFlow',
        saved,
      )

      const queried = await queryCategorySamples(
        'HKCategoryTypeIdentifierMenstrualFlow',
        {
          limit: 1,
          filter: {
            uuids: [saved.uuid],
          },
        },
      )

      const roundTripped = queried[0]
      if (!roundTripped) {
        throw new Error('queryCategorySamples returned no matching sample')
      }

      assertCategorySampleContract(
        'HKCategoryTypeIdentifierMenstrualFlow',
        roundTripped,
      )

      const options = {
        limit: 1,
        filter: { uuids: [saved.uuid] },
        fields: { metadata: true },
      }
      const id = 'HKCategoryTypeIdentifierMenstrualFlow'
      const page = await queryCompactSamplesWithAnchor(id, options)
      const row = page.samples[0]
      if (
        !page.newAnchor ||
        !row ||
        row.value !== roundTripped.value ||
        row.metadata?.HKMenstrualCycleStart !==
          roundTripped.metadata.HKMenstrualCycleStart ||
        row.source !== undefined
      ) {
        throw new Error('Unexpected compact category projection')
      }
      const next = await queryCompactSamplesWithAnchor(id, {
        ...options,
        anchor: page.newAnchor,
      })
      if (next.samples.length)
        throw new Error('Compact anchor replayed a sample')

      if (roundTripped.metadata.HKMenstrualCycleStart !== true) {
        throw new Error('Expected HKMenstrualCycleStart to survive round-trip')
      }

      await cleanupSample('HKCategoryTypeIdentifierMenstrualFlow', saved.uuid)

      return success(
        categoryScenario.id,
        categoryScenario.title,
        roundTripped,
        ['saveCategorySample', 'queryCategorySamples'],
      )
    } catch (error) {
      return failure(categoryScenario.id, categoryScenario.title, error)
    }
  },
}

// Regression for kingstinct/react-native-healthkit#379: Apple's
// HKCategoryTypeIdentifierEnvironmentalAudioExposureEvent constant carries the legacy
// raw string HKCategoryTypeIdentifierAudioExposureEvent at runtime, so this identifier
// must be translated on the native side in both directions.
const environmentalAudioExposureScenario: ContractScenario = {
  id: 'environmental-audio-exposure-roundtrip',
  title: 'Environmental Audio Exposure Event Round-trip',
  run: async () => {
    const identifier = 'HKCategoryTypeIdentifierEnvironmentalAudioExposureEvent'
    const start = new Date(Date.now() - 60_000)
    const end = new Date()

    try {
      const saved = await saveCategorySample(
        identifier,
        CategoryValueEnvironmentalAudioExposureEvent.momentaryLimit,
        start,
        end,
        {
          HKWasUserEntered: true,
        },
      )

      if (!saved) {
        throw new Error('saveCategorySample returned undefined')
      }

      assertCategorySampleContract(identifier, saved)

      const queried = await queryCategorySamples(identifier, {
        limit: 1,
        filter: {
          uuids: [saved.uuid],
        },
      })

      const roundTripped = queried[0]
      if (!roundTripped) {
        throw new Error('queryCategorySamples returned no matching sample')
      }

      assertCategorySampleContract(identifier, roundTripped)

      if (roundTripped.categoryType !== identifier) {
        throw new Error(
          `Expected categoryType ${identifier}, got ${roundTripped.categoryType}`,
        )
      }

      if (roundTripped.sampleType.identifier !== identifier) {
        throw new Error(
          `Expected sampleType.identifier ${identifier}, got ${roundTripped.sampleType.identifier}`,
        )
      }

      await cleanupSample(identifier, saved.uuid)

      return success(
        environmentalAudioExposureScenario.id,
        environmentalAudioExposureScenario.title,
        roundTripped,
        ['saveCategorySample', 'queryCategorySamples'],
      )
    } catch (error) {
      return failure(
        environmentalAudioExposureScenario.id,
        environmentalAudioExposureScenario.title,
        error,
      )
    }
  },
}

const workoutScenario: ContractScenario = {
  id: 'workout-roundtrip',
  title: 'Workout Round-trip',
  run: async () => {
    const start = new Date(Date.now() - 30 * 60_000)
    const end = new Date()

    try {
      const saved = await saveWorkoutSample(
        WorkoutActivityType.running,
        [
          {
            quantityType: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
            quantity: 1250,
            unit: 'm',
            startDate: start,
            endDate: end,
            metadata: {},
          },
        ],
        start,
        end,
        {
          distance: 1250,
        },
        {
          HKWorkoutBrandName: 'contract-harness',
          HKIndoorWorkout: true,
        },
      )

      const savedJson = saved.toJSON()
      assertWorkoutSampleContract(savedJson)

      const queried = await queryWorkoutSamples({
        limit: 1,
        filter: {
          uuids: [saved.uuid],
        },
      })

      const roundTripped = queried[0]
      if (!roundTripped) {
        throw new Error('queryWorkoutSamples returned no matching workout')
      }

      const roundTrippedJson = roundTripped.toJSON()
      assertWorkoutSampleContract(roundTrippedJson)

      if (roundTrippedJson.metadata.HKWorkoutBrandName !== 'contract-harness') {
        throw new Error('Expected HKWorkoutBrandName to survive round-trip')
      }

      await cleanupSample('HKWorkoutTypeIdentifier', saved.uuid)

      return success(
        workoutScenario.id,
        workoutScenario.title,
        roundTrippedJson,
        ['saveWorkoutSample', 'queryWorkoutSamples'],
      )
    } catch (error) {
      return failure(workoutScenario.id, workoutScenario.title, error)
    }
  },
}

export const contractScenarios: readonly ContractScenario[] = [
  quantityScenario,
  categoryScenario,
  environmentalAudioExposureScenario,
  workoutScenario,
  healthRecordsScenario,
]

export async function runAllContractScenarios() {
  const results: ContractScenarioResult[] = []

  for (const scenario of contractScenarios) {
    results.push(await scenario.run())
  }

  return results
}
