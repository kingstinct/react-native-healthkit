import type { HybridObject } from 'react-native-nitro-modules'
import type { QuantityTypeIdentifier, QueryStatisticsResponse } from '../types'
import type {
  LocationForSaving,
  WorkoutPlan,
  WorkoutRoute,
  WorkoutSample,
} from '../types/Workouts'

export interface WorkoutStatisticsBatch {
  readonly statistics: Record<string, QueryStatisticsResponse>
  readonly errors: Record<string, string>
}

export interface WorkoutProxy
  extends HybridObject<{ ios: 'swift' }>,
    WorkoutSample {
  toJSON(key?: string): WorkoutSample
  saveWorkoutRoute(locations: readonly LocationForSaving[]): Promise<boolean>
  getWorkoutPlan(): Promise<WorkoutPlan | undefined>
  getWorkoutRoutes(): Promise<readonly WorkoutRoute[]>
  getStatistic(
    quantityType: QuantityTypeIdentifier,
    unitOverride?: string,
  ): Promise<QueryStatisticsResponse | undefined>
  /** @see https://developer.apple.com/documentation/healthkit/hkworkout/statistics(for:) */
  getStatistics(units: Record<string, string>): Promise<WorkoutStatisticsBatch>
  getAllStatistics(): Promise<Record<string, QueryStatisticsResponse>>
}
