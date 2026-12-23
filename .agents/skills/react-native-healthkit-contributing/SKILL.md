---
name: react-native-healthkit-contributing
description: How to change the react-native-healthkit monorepo itself (packages/core, packages/react-native-healthkit, packages/health-records, apps/example). Use when adding or changing a HealthKit identifier, a native (Nitro/Swift) API, a hook, the Expo config plugin, codegen, tests or CI in this repository, when nitrogen/codegen or the iOS build fails, or before committing/releasing changes here. For how to *use* the library in an app, see the react-native-healthkit skill instead.
metadata:
  internal: true
---

# Contributing to react-native-healthkit

## Mental model

```
packages/core            @react-native-healthkit/core: shared TS types (src/types), createUnavailableHelpers,
                         Expo plugin building blocks (src/plugin), wire types and converters (src/wire),
                         ReactNativeHealthkitCore Swift package (Package.swift, ios/):
                         HealthKitStore, Queries, Predicates, Anchors, MetadataSerialization, WireConversion,
                         TypeIdentifiers, BackgroundDeliveryManager, and Objective-C in ios/ObjC
                         (ExceptionCatcher, BackgroundLaunchHook). No Nitro specs, no NitroModules.
packages/react-native-healthkit   @kingstinct/react-native-healthkit: Nitro specs (src/specs/*.nitro.ts),
                         Swift impls (ios/*.swift), JS wiring (src/wire, src/modules.ts, healthkit.ios.ts, healthkit.ts),
                         hooks, SDK-generated identifier types (src/generated, scripts/generate-healthkit*).
packages/health-records  @react-native-healthkit/health-records: one spec (HealthRecordsModule), FHIR types.
apps/example             Expo Router app on Expo SDK 59 (beta); prebuild → ios/RNHealthKit.xcodeproj, scheme
                         RNHealthKit. scripts/build-ios.sh builds it with SwiftPM or CocoaPods,
                         plus contract tests (apps/example/contracts).
```

- **Core has no Nitro specs.** Packages import core's TS types into their specs, and nitrogen generates a per-package Swift copy of them. So **core must be built first** (`bun run build:core`) before codegen, typecheck or builds of the other packages. `bun install` does this in `postinstall`.
- Put code in core **only when both packages need it**. Core Swift must be `public`.
- **iOS builds with SwiftPM only.** Each package has a `Package.swift`; the podspecs are just metadata the React Native CLI needs for discovery. nitrogen writes everything between `nitrogen:begin` and `nitrogen:end`, so edit only above it.
- **Nitro v1 has no `Date`, and untyped values are JSON.** Specs use *wire* types (`src/wire/types.ts`, `packages/core/src/wire`): dates are epoch milliseconds and metadata is `AnyJSON`. `src/modules.ts` is the only place that converts, so everything after it, and every exported type in `src/types`, uses `Date` and `AnyMetadata`.
- **Core's native code never imports NitroModules.** It returns plain Swift (`MetadataValue`, `HealthKitCoreError`, JSON as `Data`), and each package wraps that in Nitro's types. Keep Objective-C(++) in `packages/core/ios/ObjC` and Swift outside it: SwiftPM can't compile both in one target.
- All three packages share **one version** (changesets `fixed`), and core is an exact-pinned dependency.
- Identifiers, units, category value enums and metadata key maps are **generated from the iOS SDK**. Never hand-edit `src/generated/*`.

## Pick the workflow

| Task | Read |
| --- | --- |
| New HealthKit quantity or category identifier, category value, metadata key or workout activity type | [references/add-identifier.md](references/add-identifier.md) |
| New native function, module, hook or proxy method (Nitro spec → Swift → JS) | [references/add-native-api.md](references/add-native-api.md) |
| Checks to run, tests, CI, changesets and release | [references/verify-and-release.md](references/verify-and-release.md) |
| nitrogen, codegen, SwiftPM or Xcode build failures | [references/codegen-troubleshooting.md](references/codegen-troubleshooting.md) |

## Non-negotiables

1. After changing anything in `src/specs/` of either package, **or any type they reference** (including `packages/core/src/types`), run `bun codegen`. Use `bun codegen:healthkit` or `bun codegen:health-records` for a single package.
2. Before committing, run `bun typecheck`, `bun lint` and `bun run test` until they pass. For Swift changes, also run `bun run swiftlint`.
3. Build an app with xcodebuild when on macOS (see [verify-and-release.md](references/verify-and-release.md)). On Linux you cannot. Say so explicitly instead of claiming the native build passed.
4. Add a changeset for every user-facing feature or fix (`bunx changeset`), bumping semver correctly.
5. Every new export needs **three** entries:
   - the iOS implementation in `healthkit.ios.ts`;
   - a non-iOS stub in `healthkit.ts` via `UnavailableFnFromModule` (a missing stub is a type error);
   - a `jest.fn()` in `src/test-setup.ts`'s `mockModule` if it calls a native module.
6. Look up Apple semantics as Markdown: append `.md` to any developer.apple.com documentation URL, e.g. `https://developer.apple.com/documentation/healthkit/hkhealthstore.md`. The metadata header's `availability` tells you the iOS version to gate on. Put the Apple link in the spec's JSDoc with `@see`.
7. Match the mapping philosophy: keep names and serialization **as close to HealthKit as possible**, so Apple's docs keep applying.

## Conventions

- **TypeScript:** Biome with single quotes, no semicolons and 2-space indent. `useExhaustiveDependencies` and `useHookAtTopLevel` are errors. `bun lint-fix` autofixes.
- **Swift:**
  - Async natives return `any Promise<T>`, created with `.async { ... }`. Callbacks are `any Callback<Args, Void>`.
  - Implementations are `final class`; their initializers `throw` and call `try super.init()`.
  - Throw or warn with each package's `ios/Helpers.swift` helpers (`runtimeErrorWithPrefix`, `warnWithPrefix`).
  - HealthKit raises Objective-C exceptions (for example on a bad unit string or invalid statistics options), and Swift can't catch those. Wrap such calls with core's `runCatchingObjCExceptions { }`, and parse unit strings with `parseUnitStringSafe(_:)` rather than `HKUnit(from:)`.
  - Gate symbols newer than the Xcode 27.0 SDK with `#if compiler(>=X)` **and** `#available(iOS N, *)` (see add-native-api).
- **Commits:** Conventional commits (commitlint runs in husky `commit-msg`). `pre-commit` runs lint-staged (biome and swiftlint --fix). `pre-push` runs `bun run test && bun run typecheck`.
