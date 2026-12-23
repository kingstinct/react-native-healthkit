# @kingstinct/exact-healthkit

Apple HealthKit for [Exact](https://github.com/expo/exact) apps. It exposes the
same functionality as
[`@kingstinct/react-native-healthkit`](https://github.com/kingstinct/react-native-healthkit/tree/master/packages/react-native-healthkit), under the same
names, as an Exact package: an interface (`exact.json`) and a Swift
implementation for iOS (`apple/`).

> Exact is pre-alpha, and so is this package. Expect both to change.

[`apps/exact-example`](https://github.com/kingstinct/react-native-healthkit/tree/master/apps/exact-example)
is a whole app using it: today's activity, workouts, and saving a weight.

## Install

```sh
bun add @kingstinct/exact-healthkit
```

An app that reads or writes health data grants it in `app.ts`, with the purpose
text in `strings/en.json`, and names its privacy policy in `app.json`
(`"privacy_policy": "https://…"`). Exact derives the HealthKit entitlement and
`NSHealthShareUsageDescription` / `NSHealthUpdateUsageDescription` from the
grants, so there is no config plugin to add.

```ts
export const grants = 'device.health-read purpose.health\ndevice.health-write purpose.healthWrite'
```

## Use

From Contract:

```contract
use requestAuthorization, queryQuantitySamples, QuantitySample from "@kingstinct/exact-healthkit"

component Steps
  resource steps = queryQuantitySamples(identifier="HKQuantityTypeIdentifierStepCount", limit=20) as shape QuantitySample[] else empty()
  mutation asked as shape bool
  action ask
    send asked = requestAuthorization(toRead=["HKQuantityTypeIdentifierStepCount"])
  view
    column
      for s in steps key=s.uuid
        text `${s.quantity} ${s.unit}`
      button press=ask
        text "Allow Health access"
```

From data code, each name is a function taking one options object:

```ts
import { queryStatisticsCollectionForQuantity } from '@kingstinct/exact-healthkit'

const days = await queryStatisticsCollectionForQuantity({
  identifier: 'HKQuantityTypeIdentifierStepCount',
  statistics: ['cumulativeSum'],
  unit: 'count',
  anchorDate: Date.UTC(2026, 9, 1),
  intervalComponents: { minute: null, hour: null, day: 1, month: null, year: null },
})
```

## How it maps to react-native-healthkit

| react-native-healthkit | here |
| --- | --- |
| positional arguments and an `options` object | keyword options, flattened (`identifier=`, `limit=`, `filter=` …) |
| `Date` | ms since the epoch (`number`) |
| `metadata` (`AnyMap`) | `MetadataEntry[]`: `{ key, stringValue, numberValue, boolValue, dateValue, quantityValue }`, one value set |
| numeric enums (`WorkoutActivityType`, `BloodType` …) | their raw values, as `number` |
| `filter.OR` / `AND` / `NOT` | `anyOf` / `allOf` / `noneOf`, with the same semantics |
| `filter.sources: SourceProxy[]` | `sourceBundleIdentifiers: string[]` |
| `filter.workout: WorkoutProxy` | `workoutUuid: string` |
| `WorkoutProxy` methods | `getWorkoutRoutes`, `getWorkoutPlan`, `getWorkoutStatistic`, `getAllWorkoutStatistics`, `saveWorkoutRoute`, each taking `workoutUuid` |
| `getAllStatistics()` record | `WorkoutStatistic[]` (`{ quantityType, statistics }`) |
| correlation `objects` | `quantitySamples` and `categorySamples` |
| `getEarliestAuthorizedSampleDates` record | `EarliestAuthorizedSampleDate[]` |
| `areObjectTypesAvailable` record | `ObjectTypeAvailability[]` |
| `subscribeToChanges`, `useMostRecent…` and the other hooks | every read is live: an `HKObserverQuery` re-asks its readers when the type changes |
| sync and `…Async` pairs | one name; every name answers asynchronously |
| `save…` answering `T \| undefined` | answers `T`, or fails |

A call's options that are `option<…>` may be left out, from Contract and from
data code alike (`queryQuantitySamples({ identifier, limit: 5 })`); data code
leaves one out rather than passing `null`, which its types refuse. A shape's
fields are all written, even when they are options: data code passes `null`
for one it leaves out (`{ ...filter, date: null }`), and Contract writes every
field of a record it builds (`none` for one it leaves out).

### Permissions

Each HealthKit type is its own permission: `healthkit.read.<identifier>` and
`healthkit.share.<identifier>`. `requestAuthorization(toShare=, toRead=)` asks
for every one it names in one sheet. HealthKit takes no correlation type in a
request, so one is asked as the types it holds:
`HKCorrelationTypeIdentifierBloodPressure` as systolic and diastolic blood
pressure, `HKCorrelationTypeIdentifierFood` as the dietary types. A read of a type the app never asked for
fails with `NotAllowedError` naming `requestAuthorization`. As with HealthKit
itself, a read the person denied is not an error: it answers only the samples
this app wrote.

### Not here yet

- **Background delivery** (`enableBackgroundDelivery`, `configureBackgroundTypes`
  and friends). Exact's iOS host wakes an app only for the kinds of wake it
  knows (regions, transfers); a HealthKit wake needs one added to the host.
  Live reads cover changes while the app runs.

### Errors

Failures carry DOM error names: `NotAllowedError` (authorization),
`NotSupportedError` (no Health data on this device, a type this OS lacks, any
platform but iOS), `NotReadableError` (the store is locked while the device is),
`TypeError` (a bad argument), `NotFoundError` (an unknown workout uuid).

HealthKit raises an Objective-C exception, which Swift cannot catch, for a unit
string it cannot parse or a request to write a read-only type. This package
checks both before HealthKit sees them and fails with `TypeError` instead.
Likewise a filter's `operatorType` and a workout `duration`'s
`predicateOperator` take only the comparisons HealthKit's predicates take
(`NSComparisonPredicate.Operator`: less than, less than or equal, greater than,
greater than or equal, equal, not equal); any other is a `TypeError`.
`authorizationStatusFor` refuses a correlation type with `TypeError`, as
HealthKit would raise: ask for the types it holds.

## Under the agent

Under Exact's agent the package opens no `HKHealthStore`: it answers from an
in-memory store seeded with `fixture/health.json` (compiled in) and keeps what
the app saves and deletes, so a drive reads its own writes back. The agent's
`store` word swaps the store: a file name in `fixture/`, or inline JSON in the
same format:

```sh
bun exact.mjs agent ios 'prefer extension exact-healthkit.store="{\"quantities\": []}"' tree
```

Its `now` word, as `@exact/health`'s, is the store's present: a local date-time
(`2026-10-14T12:00`) in the drive's time zone (`EXACT_AGENT_TIME_ZONE`, UTC
unless the drive names one). No sample that starts at or after it is seen, and
statistics stop there.

The store holds quantity, category, correlation, workout and state of mind
samples and the characteristics; other reads answer empty.

`now` and the time zone set what a drive sees as today: statistics buckets
are calendar intervals in `EXACT_AGENT_TIME_ZONE`, as HealthKit's are in the
device's zone.

## Development

`exact.json` is generated by `scripts/manifest.mjs`, and `apple/Tables.swift`
(read-only types, canonical units, metadata key kinds and the default fixture)
by `scripts/tables.mjs` from react-native-healthkit's HealthKit schema. Edit
those and run `bun run manifest` and `bun run tables`; `bun run check` fails
when either is stale.

A release keeps `exact.json`'s version with `package.json`'s: the release
workflow's `changeset version` is the root `changeset-version` script, which
runs the manifest after it, and `prepublishOnly` refuses a stale one.

`test/drive.mjs` makes a conformance app (`test/fixture`) with `exact new`,
installs this package into it as `bun pm pack` packs it, and drives it on an
iOS simulator under the agent (the first drive builds it). `EXACT` names the
Exact checkout, as an app's `exact.mjs` reads it; the app is removed afterwards
unless `--keep`:

```sh
EXACT=/path/to/exact bun test/drive.mjs --sim <udid> --dir /somewhere/with/space
```
