import {
  queryCompactSamples,
  queryQuantitySamples,
} from '@kingstinct/react-native-healthkit'

/** Run after authorization, with a fixed dataset. Profile peak RSS separately in Instruments. */
export async function benchmarkCompactSamples(limit: number, compact: boolean) {
  const identifier = 'HKQuantityTypeIdentifierHeartRate'
  const options = { limit, unit: 'count/min' } as const
  const start = performance.now()
  const rows = compact
    ? await queryCompactSamples(identifier, {
        ...options,
        fields: { source: true, device: true },
      })
    : await queryQuantitySamples(identifier, options)
  const elapsedMs = performance.now() - start
  return {
    compact,
    limit,
    count: rows.length,
    elapsedMs,
    sum: rows.reduce(
      (total, row) => total + ('quantity' in row ? row.quantity : row.value),
      0,
    ),
  }
}
