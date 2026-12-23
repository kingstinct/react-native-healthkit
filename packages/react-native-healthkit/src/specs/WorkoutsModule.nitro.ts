import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'
import type { WorkoutConfiguration } from '../types/WorkoutKit'
import type { WorkoutActivityType, WorkoutTotals } from '../types/Workouts'
import type {
  QuantitySampleForSaving,
  QueryWorkoutSamplesWithAnchorResponse,
  WorkoutQueryOptions,
  WorkoutQueryOptionsWithAnchor,
} from '../wire/types'
import type { WorkoutProxy } from './WorkoutProxy.nitro'

export * from '#nitro/WorkoutsModule'

@iOS({ language: 'swift', implementation: { className: 'WorkoutsModule' } })
export declare class WorkoutsModule extends HybridObject {
  constructor()

  saveWorkoutSample(
    workoutActivityType: WorkoutActivityType,
    quantities: readonly QuantitySampleForSaving[],
    startDate: number,
    endDate: number,
    totals: WorkoutTotals | undefined,
    metadata: AnyJSON,
  ): Promise<WorkoutProxy>

  queryWorkoutSamplesWithAnchor(
    options: WorkoutQueryOptionsWithAnchor,
  ): Promise<QueryWorkoutSamplesWithAnchorResponse>

  queryWorkoutSamples(options: WorkoutQueryOptions): Promise<WorkoutProxy[]>

  /**
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/1648358-startwatchapp Apple Docs }
   */
  startWatchAppWithWorkoutConfiguration(
    workoutConfiguration: WorkoutConfiguration,
  ): Promise<boolean>
}
