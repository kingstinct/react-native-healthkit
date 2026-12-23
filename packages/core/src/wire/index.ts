/**
 * The boundary between the packages' public types and what crosses Nitro.
 *
 * Nitro v1 has no `Date` and passes untyped values as JSON, so the specs use
 * *wire* types: dates are epoch milliseconds and metadata is `AnyJSON`. Each
 * package's `modules.ts` converts, so nothing past it ever sees a wire value.
 *
 * Internal to the react-native-healthkit packages; not covered by semver.
 */
export * from './convert'
export * from './hybrid'
export type * from './types'
