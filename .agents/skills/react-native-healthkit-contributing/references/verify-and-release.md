# Verify, test and release

## Local checks (run from the repo root)

| Command | What it does | When |
| --- | --- | --- |
| `bun install` | Installs deps; `postinstall` builds core and the Expo plugins | After pulling or adding deps |
| `bun codegen` | build:core, then nitrogen for both packages | After spec or referenced-type changes |
| `bun typecheck` | Root `tsc --noEmit` | Always |
| `cd packages/react-native-healthkit && bun run typecheck` | Also compiles `src/type-tests` (type-level assertions for generated typing) | After typing changes |
| `bun lint` / `bun lint-fix` | Biome check / autofix | Always |
| `bun run test` | `bun test` in all three packages (react-native-healthkit preloads `src/test-setup.ts`, which mocks Nitro) | Always |
| `bun run swiftlint` | SwiftLint (generated code excluded) | Swift changes |
| `cd packages/react-native-healthkit && bun run check:generated` | Regenerates from the SDK and fails on diff (macOS, newest Xcode) | Generator or identifier changes |

## Native build (macOS only)

`apps/example` is one app that builds with either dependency manager. It is on Expo SDK 59, which is in beta. `ios/` is generated and gitignored.

```sh
xcrun simctl list devices available          # pick a simulator UUID
cd apps/example
SIMULATOR_ID=<UUID> bun run build-sim            # Swift Package Manager
SIMULATOR_ID=<UUID> bun run build-sim:cocoapods  # CocoaPods
```

Both run `scripts/build-ios.sh`, and so does CI. It regenerates `ios/` with `expo prebuild --clean` and builds. Without `SIMULATOR_ID` it builds for the generic simulator destination.

- **The switch** is `IOS_DEPENDENCY_MANAGER=swiftpm|cocoapods`, read by `app.config.ts`, which sets `ios.useCocoaPods`. Everything else is in `app.json`. For `expo run:ios` or a manual `expo prebuild` the default is SwiftPM.
- **CocoaPods fails for now** in `pod install` with "The `NitroModules` pod failed to validate … spec is empty". Nitro v1 gets CocoaPods support in [margelo/nitro#2054](https://github.com/margelo/nitro/pull/2054). After that our podspecs need:
  - in the two Nitro packages: `require` Nitro's `cocoapods.rb`, call `Nitro::CocoaPods.configure_library(s, generated_directory: 'nitrogen/generated', swift_sources: ['ios'])` and depend on `ReactNativeHealthkitCore`;
  - in core: the podspec it had before the Nitro v1 migration (see the file's `git log`), with iOS 16. It needs no Nitro;
  - `use_nitro_modules!` and `nitro_post_install(installer)` in the app's Podfile. With Expo that takes a config plugin.

  The example also needs `expo-modules-autolinking` 59.0.6 or later then. Before that, `pod install` fails with "Unable to find a specification named `expo-dev-menu/Main`" ([expo/expo#55774](https://github.com/expo/expo/issues/55774)).
- With SwiftPM, open or build `ios/RNHealthKit.xcodeproj`; with CocoaPods the `.xcworkspace`. Don't pass `-sdk iphonesimulator`: it also applies to Expo's Swift macros, which are built for the Mac.
- SwiftPM links the packages from `packages/`, so Swift edits only need an Xcode build. After adding or removing files, dependencies or running codegen, build with the script again.
- To check a bare React Native app, create one outside the repo with packed tarballs. Our packages must be linked by `npx react-native spm` there:
  ```sh
  npx @react-native-community/cli init HealthkitTest --version 0.89.1 --pm npm --skip-git-init
  # in packages/{core,react-native-healthkit,health-records}: bun run build && npm pack
  npm install <the three .tgz> react-native-nitro-modules@<version> nitro-core@<version>
  # set IPHONEOS_DEPLOYMENT_TARGET to 16.0, add the HealthKit entitlement and usage strings
  npx react-native spm add --deintegrate
  ```
- Build Release too (`CONFIGURATION=Release`) when you change Nitro specs: Debug freezes Nitro's prototypes and checks more, Release strips dead code.
- Use the simulator **UUID**, not its name: several simulators can share a name.
- Xcode 27 is the only supported major: Nitro v1 needs Swift 6.4.
- On Linux (cloud agents) you can't run xcodebuild, swiftlint or check:generated. Run the TS checks, then state clearly that the native build still needs verifying on macOS or in CI.

## Contract tests (end-to-end on a simulator)

- `bun run test:contracts`, i.e. `apps/example/scripts/run-healthkit-contracts.sh [SIMULATOR_ID]`.
- It needs a built example app on a booted simulator. It launches the app with the `contracts` route and waits for a JSON report.
- Scenarios live in `apps/example/contracts/` (`scenarios.ts`, `healthRecordsScenario.ts`, `memoryBenchmark.ts`).
- On an iOS 27.0 simulator every HealthKit call can hang, because the system's `dasd` deadlocks. The script restarts it once a minute while it waits. By hand: `xcrun simctl spawn <id> launchctl kickstart -k user/foreground/com.apple.dasd`.
- Useful env vars: `SIMULATOR_ID`, `REPORT_TIMEOUT_SECONDS`, `CONTRACT_DIAGNOSTICS_DIR`.

## CI (`.github/workflows/test.yml`)

- **Jobs:** `test`, `typecheck`, `lint`, `swiftlint`, `verify-generated`, `build-ios-example` and `build-ios`. The iOS jobs share `.github/actions/setup-ios`, which selects the newest Xcode 27.
- **`build-ios-example`** has two legs, SwiftPM and CocoaPods. Each does build:core, codegen and `scripts/build-ios.sh`. The SwiftPM leg also runs the contract tests. The CocoaPods leg stays red until Nitro supports it.
- **`build-ios`** is the required check. It fails if either leg failed.
- **Path filters** skip the heavy iOS jobs when no native or contract-relevant files changed.
- **`package-preview.yml`** publishes pkg-pr-new previews of `./packages/*` for PRs.

## Changesets and release

- Create one with `bunx changeset` (or `bun run create-changeset`) and pick packages and bump type:
  - `patch`: fix;
  - `minor`: new API or identifier;
  - `major`: breaking change (renames, removed exports, changed return shapes).
- The three packages are `fixed`: they always release with one shared version, and core is exact-pinned.
- Changes to docs, the example app or CI don't need a changeset (`react-native-healthkit-example` is ignored).
- Release is automated. `autopublish.yml` opens a "Version Packages" PR via changesets/action. Merging it runs `bun run changeset-release`, which builds core, copies the root README into the package and publishes with npm OIDC.
