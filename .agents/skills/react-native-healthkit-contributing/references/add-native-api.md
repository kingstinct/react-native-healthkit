# Adding a native API

Paths below are for `packages/react-native-healthkit`. `packages/health-records` is the same, with a single spec (`HealthRecordsModule`) and `healthRecords.ios.ts` / `healthRecords.ts`.

## 0. Decide where it lives

- **Existing module or a new one?** Add to the module whose HealthKit area it belongs to: `CoreModule` (store-level: auth, background, sources, deletes), `QuantityTypeModule`, `CategoryTypeModule`, `WorkoutsModule`, and so on. Create a new module only for a new HealthKit area.
- **Proxy method?** Methods on returned objects (for example workout routes) go in `WorkoutProxy.nitro.ts` / `SourceProxy.nitro.ts`.
- **Core or package?** Put Swift helpers in core's `ios/`, or types in `packages/core/src/types`, **only if both packages use them**. Otherwise keep them in the package.
- **Read Apple's doc first:** `https://developer.apple.com/documentation/healthkit/<symbol>.md`. Note the `availability` header (iOS version) and whether the API is async, throws, or raises Objective-C exceptions.

## 1. Spec (`src/specs/<Module>.nitro.ts`)

```ts
import { type HybridObject, iOS } from 'nitro-core'

export * from '#nitro/CoreModule'

@iOS({ language: 'swift', implementation: { className: 'CoreModule' } })
export declare class CoreModule extends HybridObject {
  constructor()

  /**
   * What it does, in HealthKit terms. Mention iOS requirements and behaviour on older iOS.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkhealthstore/earliestauthorizedsampledate(for:) Apple Docs}
   */
  getEarliestAuthorizedSampleDates(
    objectTypeIdentifiers: readonly ObjectTypeIdentifier[],
  ): Promise<Record<string, number>>
}
```

- Specs are declared classes. Only modules created from JS have a `constructor()`; proxies returned by native don't. The re-export of `#nitro/<Class>` is the runtime class nitrogen generates.
- nitrogen reads only members declared in the class itself. `implements` adds nothing, so repeat the members and add a check to `src/type-tests/wire.ts`.
- Keep names and argument order close to HealthKit.
- Types are limited to what Nitro supports: primitives, arrays, `Record`, interfaces, enums, unions of string literals, `Promise`, functions, other HybridObjects and `AnyJSON`.
- **Dates and metadata need wire types.** Nitro v1 has no `Date`, and `metadata?: AnyJSON` is rejected.
  - The public type goes in `src/types` with `Date` and `AnyMetadata`, as an app sees it.
  - The wire type goes in `src/wire/types.ts` **under the same name** (it names the Swift struct), derived with `extends Without<Public.X, 'startDate' | …>` and only the changed fields: `EpochMilliseconds` and a required `metadata: AnyJSON`. Extend `BaseSample` from `@react-native-healthkit/core/wire` for samples.
  - The converter goes in `src/wire/convert.ts`. Write one per shape and spread the rest; a forgotten date is then a type error.
  - A type with neither can be used in the spec directly.
- A required parameter can't follow an optional one, so with `metadata: AnyJSON` last, write `totals: WorkoutTotals | undefined`.
- Loosely typed natives can get a **typed** overlay interface in `src/types/TypedModules.ts` (e.g. `QuantityTypeModuleTyped`, which narrows `unit`, `metadata` and category `value` by identifier generic). It is applied with an `as` cast in `src/modules.ts`, next to an `InterfaceAssertion`.
- **New module only:** create it in `src/modules.ts` with `new FooModule()`, and add its name to the list in `src/test-setup.ts`.

## 2. Codegen

```sh
bun codegen:healthkit   # builds core, runs nitrogen, builds the plugin
```

This generates `nitrogen/generated/**` (gitignored) with a `Hybrid<Module>Spec` Swift protocol to implement, and updates the generated part of `Package.swift` (committed). `bun codegen` does both packages.

## 3. Swift (`ios/<Module>.swift`)

```swift
import HealthKit
import NitroModules
import ReactNativeHealthkitCore

final class CoreModule: HybridCoreModuleSpec {
  func getEarliestAuthorizedSampleDates(objectTypeIdentifiers: [ObjectTypeIdentifier]) -> any Promise<[String: Double]> {
    return .async {
      guard #available(iOS 27.0, *) else {
        return [String: Double]() // graceful fallback on older iOS
      }
      let types = objectTypesFromArray(typeIdentifiers: objectTypeIdentifiers)
      let dates = try await healthStore.earliestAuthorizedSampleDate(for: types)
      return dates.reduce(into: [String: Double]()) { $0[$1.key.identifier] = $1.value.epochMilliseconds }
    }
  }
}
```

- `healthStore` is the shared `HKHealthStore` from core. Never create another one.
- **Newer APIs need `#available`** for older iOS at runtime. Nitro v1 needs Xcode 27, so `#if compiler(>=…)` is only needed for SDKs newer than that. Prefer a neutral fallback with a warning over throwing, unless there is no meaningful fallback.
- Dates: `Date(epochMilliseconds:)` and `.epochMilliseconds`, from core's `WireConversion.swift`. Don't multiply by 1000 yourself, it is off by a millisecond for some dates.
- Reuse core helpers:
  - identifier → type: `TypeIdentifiers.swift`
  - filter → `NSPredicate`: `Predicates.swift`, plus `PredicateHelpers.swift` in the package
  - anchors: `Anchors.swift`
  - metadata serialization: `MetadataSerialization.swift`; to and from Nitro's `AnyJSON`: `serializeMetadata` and `deserializeMetadata` in the package's `MetadataConversion.swift`
  - Objective-C exception safety: `runCatchingObjCExceptions`, `parseUnitStringSafe`
- Returning native objects that need follow-up calls? Make them a HybridObject proxy like `WorkoutProxy`, and report `memorySize`. Otherwise return plain structs.
- Run `bun run swiftlint` (config: `.swiftlint.yml`).

## 4. JS wiring

0. **`src/modules.ts`** (only if it takes or returns a date or metadata): add an override that converts, next to the others. It gets the native method and returns the public one:
   ```ts
   getEarliestAuthorizedSampleDates:
     (native) =>
     async (objectTypeIdentifiers: readonly Public.ObjectTypeIdentifier[]) =>
       native(objectTypeIdentifiers).then((dates) =>
         convert.recordFromWire(dates, dateFromWire),
       ),
   ```
   Keep them `async`, so an invalid argument rejects. For a member of `WorkoutProxy`, add it to `createWorkoutPrototype` in `src/wire/convert.ts`. `src/type-tests/wire.ts` fails if a wire date is reachable from any module.
1. **`src/healthkit.ios.ts`**: `export const getEarliestAuthorizedSampleDates = Core.getEarliestAuthorizedSampleDates.bind(Core)`. Add it to the `export default { ... }` object too.
2. **`src/healthkit.ts`** (Android/web): a stub with a neutral return value that matches the iOS signature, also added to `HealthkitModule`:
   ```ts
   export const getEarliestAuthorizedSampleDates = UnavailableFnFromModule('getEarliestAuthorizedSampleDates', Promise.resolve({}))
   ```
   `HealthkitModule` is typed as `Omit<typeof ReactNativeHealthkit, 'default'>`, so forgetting this is a `bun typecheck` error.
3. **Hooks** (optional) go in `src/hooks/useX.ts`. They are exported from `healthkit.ios.ts` and stubbed in `healthkit.ts`.
   - Keep callbacks in refs (see `useSubscribeToChanges`) so inline callbacks don't resubscribe.
   - Satisfy Biome's `useExhaustiveDependencies`.
4. **`src/test-setup.ts`**: add `getEarliestAuthorizedSampleDates: jest.fn()` to `mockModule`, so every hybrid object mock has it. All mocked modules share it as their prototype: in a test, `CoreModule.prototype.fn` (from the spec) is what crosses to native, and `Core.fn` is the converted function.
5. **Example app (recommended):** exercise it in `apps/example/app/(tabs)/…`. If it's worth guarding end-to-end, add a scenario in `apps/example/contracts/scenarios.ts`.

## 5. Tests, changeset, verify

- Add a unit test next to the hook or util (`*.test.ts`, `bun:test` plus `@testing-library/react-native`). Mock native calls with `jest.spyOn(Core, 'fn')`.
- Add a changeset: `minor` for a new API, `patch` for a fix.
- Follow [verify-and-release.md](verify-and-release.md).

Template commit: `029edee` touched the spec, `CoreModule.swift`, `healthkit.ios.ts`, `healthkit.ts`, `test-setup.ts` and a changeset. That is the minimal complete set for a new function.

## Expo config plugin changes

- Package plugins live in `app.plugin.ts`. They compose `withHealthKit` and `withUsageDescription` from `@react-native-healthkit/core/plugin` (`packages/core/src/plugin/index.ts`).
- The plugins are compiled to a gitignored `app.plugin.js` by `bun run build:plugins` (root) or `bun run build:plugin` (package). Rebuild before testing with `expo prebuild` in `apps/example`.
- Keep options backwards compatible, and document new options in the README and in the consumer skill (`skills/react-native-healthkit/references/setup.md`).
