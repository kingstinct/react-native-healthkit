import type { AnyJSON } from '@react-native-healthkit/core/wire'
import { type HybridObject, iOS } from 'nitro-core'
import type {
  Device,
  Quantity,
  QuantityTypeIdentifier,
  SampleType,
  SourceRevision,
  WorkoutActivityType,
  WorkoutPlan,
} from '../types'
import type {
  LocationForSaving,
  QueryStatisticsResponse,
  WorkoutActivity,
  WorkoutEvent,
  WorkoutRoute,
  WorkoutSample,
} from '../wire/types'

export * from '#nitro/WorkoutProxy'

// nitrogen only reads members declared here, so the ones of WorkoutSample are
// repeated. type-tests/wire.ts verifies that none is missing.
@iOS({ language: 'swift', implementation: { className: 'WorkoutProxy' } })
export declare class WorkoutProxy
  extends HybridObject
  implements WorkoutSample
{
  readonly uuid: string
  readonly sourceRevision: SourceRevision
  readonly device?: Device
  readonly metadata: AnyJSON
  readonly sampleType: SampleType
  readonly startDate: number
  readonly endDate: number
  readonly hasUndeterminedDuration: boolean
  readonly workoutActivityType: WorkoutActivityType
  readonly duration: Quantity
  readonly totalEnergyBurned?: Quantity
  readonly totalDistance?: Quantity
  readonly totalSwimmingStrokeCount?: Quantity
  readonly totalFlightsClimbed?: Quantity
  readonly events?: readonly WorkoutEvent[]
  readonly activities?: readonly WorkoutActivity[]

  toJSON(key?: string): WorkoutSample
  saveWorkoutRoute(locations: readonly LocationForSaving[]): Promise<boolean>
  getWorkoutPlan(): Promise<WorkoutPlan | undefined>
  getWorkoutRoutes(): Promise<readonly WorkoutRoute[]>
  getStatistic(
    quantityType: QuantityTypeIdentifier,
    unitOverride?: string,
  ): Promise<QueryStatisticsResponse | undefined>
  getAllStatistics(): Promise<Record<string, QueryStatisticsResponse>>
}
