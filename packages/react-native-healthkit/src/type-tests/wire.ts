import type { Source } from '@react-native-healthkit/core'
import type * as modules from '../modules'
import type { SourceProxy as NativeSourceProxy } from '../specs/SourceProxy.nitro'
import type { WorkoutProxy as NativeWorkoutProxy } from '../specs/WorkoutProxy.nitro'
import type {
  FilterForSamples,
  QuantitySample,
  WorkoutProxy,
  WorkoutSample,
} from '../types'
import type * as Wire from '../wire/types'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false
type Expect<T extends true> = T
type IsNever<T> = [T] extends [never] ? true : false

// nitrogen only sees members declared in the class itself, and `implements`
// doesn't complain about a missing optional one.
export type SpecsDeclareEverything = [
  Expect<IsNever<Exclude<keyof WorkoutSample, keyof NativeWorkoutProxy>>>,
  Expect<IsNever<Exclude<keyof Source, keyof NativeSourceProxy>>>,
]

// Wire types keep the public names, so make sure they stay different types.
export type WireIsNotPublic = [
  Expect<Equal<Wire.QuantitySample['startDate'], number>>,
  Expect<Equal<QuantitySample['startDate'], Date>>,
]

/**
 * Whether a wire value is reachable from `T`: a `startDate` and the like that
 * is a number, or a native workout.
 */
type DateKeys =
  | 'startDate'
  | 'endDate'
  | 'start'
  | 'end'
  | 'date'
  | 'from'
  | 'to'
  | 'scheduledDate'
type Leaks<T, Depth extends 0[] = []> = Depth['length'] extends 6
  ? never
  : T extends Date | string | number | boolean | bigint | null | undefined
    ? never
    : T extends (...args: infer TArgs) => infer TResult
      ? Leaks<TArgs[number] | Awaited<TResult>, [...Depth, 0]>
      : T extends readonly (infer TItem)[]
        ? Leaks<TItem, [...Depth, 0]>
        : {
            [K in keyof T]-?: K extends DateKeys
              ? number extends T[K]
                ? K
                : Leaks<T[K], [...Depth, 0]>
              : K extends 'metadata'
                ? never
                : Leaks<T[K], [...Depth, 0]>
          }[keyof T]

export type NothingLeaksThroughModules = Expect<
  IsNever<Leaks<(typeof modules)[keyof typeof modules]>>
>

export type LeaksDetectsWireTypes = [
  Expect<Equal<Leaks<Wire.QuantitySample>, 'startDate' | 'endDate'>>,
  Expect<Equal<IsNever<Leaks<(f: Wire.FilterForSamples) => void>>, false>>,
  Expect<Equal<IsNever<Leaks<() => Promise<NativeWorkoutProxy[]>>>, false>>,
  Expect<IsNever<Leaks<FilterForSamples>>>,
  Expect<IsNever<Leaks<WorkoutProxy>>>,
]
