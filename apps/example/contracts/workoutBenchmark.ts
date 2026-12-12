import type { WorkoutProxyTyped } from '@kingstinct/react-native-healthkit'

/** Run on the same already-loaded workouts, outside the query and upload. */
export async function benchmarkWorkoutStatistics(
  workouts: readonly WorkoutProxyTyped[],
) {
  const units = {
    HKQuantityTypeIdentifierHeartRate: 'count/min',
    HKQuantityTypeIdentifierActiveEnergyBurned: 'kcal',
    HKQuantityTypeIdentifierBasalEnergyBurned: 'kcal',
  } as const
  const measure = async (
    read: (workout: WorkoutProxyTyped) => Promise<unknown>,
  ) => {
    const start = performance.now()
    for (const workout of workouts) await read(workout)
    return performance.now() - start
  }
  return {
    workouts: workouts.length,
    individualMs: await measure(async (workout) => {
      for (const key of Object.keys(units) as (keyof typeof units)[]) {
        await workout.getStatistic(key, units[key])
      }
    }),
    allMs: await measure((workout) => workout.getAllStatistics()),
    batchMs: await measure((workout) => workout.getStatistics(units)),
  }
}
