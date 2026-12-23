---
"@react-native-healthkit/core": major
"@kingstinct/react-native-healthkit": major
"@react-native-healthkit/health-records": major
---

Migrate to Nitro v1 and Swift Package Manager.

**New requirements**

- React Native 0.88 or later, with the iOS app on Swift Package Manager (`npx react-native spm`). CocoaPods is not supported.
- With Expo: SDK 59 (in beta), with `"ios": { "useCocoaPods": false }` in the app config. The config plugins work as before. SDK 58's experimental SwiftPM setting is untested.
- iOS 16 or later.
- Xcode 27 (Swift 6.4).
- Exactly `1.0.0-nightly.145.g8bde43445887` of `react-native-nitro-modules` and of the new peer dependency `nitro-core`. `@react-native-healthkit/core` no longer has to be listed in your own `package.json`.

**The JavaScript API is unchanged**: dates are still `Date` objects and metadata is still optional. These edge cases behave differently:

- An invalid `Date` now rejects with an error naming the argument, instead of being read as an arbitrary date.
- Methods that return a Promise and take a date, a filter or metadata now reject when such an argument has the wrong type. They used to throw before returning a Promise. With `await` there is no difference; with `.catch()` the error now arrives there.
- `NaN`, `Infinity` and an invalid `Date` in metadata now reject when saving, at any depth. When HealthKit holds such a value it is read as `null`.
- A `Date` in metadata is saved as an ISO string.
- Some dates used to come back one millisecond early because of rounding. They no longer do.
- Modules, workouts and sources no longer have the `name` property that Nitro added to native objects. A source's own `name` is unaffected.
