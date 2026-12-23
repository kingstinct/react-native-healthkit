# Example app

Shows the packages in `packages/`, and runs the [contract tests](contracts/) that CI uses. It is on Expo SDK 59, which is in beta, and doesn't run in Expo Go.

## Run it

From the repo root:

```sh
bun install
bun codegen
cd apps/example
bun run ios
```

You need Xcode 27.

## Two builds of one app

The iOS project is generated, so the same app can be built with either dependency manager:

| | Command | Open in Xcode |
| --- | --- | --- |
| Swift Package Manager (default) | `bun run build-sim` | `ios/RNHealthKit.xcodeproj` |
| CocoaPods | `bun run build-sim:cocoapods` | `ios/RNHealthKit.xcworkspace` |

Both regenerate `ios/`, so don't keep changes there. `app.config.ts` holds the only difference: it sets `ios.useCocoaPods` from `IOS_DEPENDENCY_MANAGER`.

**CocoaPods doesn't build yet.** `pod install` stops at "The `NitroModules` pod failed to validate", until Nitro v1 supports CocoaPods ([margelo/nitro#2054](https://github.com/margelo/nitro/pull/2054)).

## Contract tests

With the app built and [applesimutils](https://github.com/wix/AppleSimulatorUtils) installed:

```sh
bun run contracts <SIMULATOR_UUID>
```
