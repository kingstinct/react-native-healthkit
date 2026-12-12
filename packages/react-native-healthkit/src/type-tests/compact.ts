import {
  queryCompactSamples,
  queryCompactSamplesWithAnchor,
} from '../healthkit.ios'

const heart = 'HKQuantityTypeIdentifierHeartRate'
const sleep = 'HKCategoryTypeIdentifierSleepAnalysis'
queryCompactSamples(heart, { limit: 20, unit: 'count/min' })
queryCompactSamplesWithAnchor(sleep, { limit: 20, fields: { metadata: true } })
// @ts-expect-error The row has no unit, so quantities must specify it.
queryCompactSamples(heart, { limit: 1 })
// @ts-expect-error A heart rate isn't a mass.
queryCompactSamplesWithAnchor(heart, { limit: 1, unit: 'kg' })
// @ts-expect-error Category values have no unit.
queryCompactSamples(sleep, { limit: 1, unit: 'count' })
