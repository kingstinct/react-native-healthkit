# @kingstinct/react-native-healthkit

[![Test Status](https://github.com/Kingstinct/react-native-healthkit/actions/workflows/test.yml/badge.svg)](https://github.com/Kingstinct/react-native-healthkit/actions/workflows/test.yml)
[![Latest version on NPM](https://img.shields.io/npm/v/@kingstinct/react-native-healthkit)](https://www.npmjs.com/package/@kingstinct/react-native-healthkit)
[![Downloads on NPM](https://img.shields.io/npm/dt/@kingstinct/react-native-healthkit)](https://www.npmjs.com/package/@kingstinct/react-native-healthkit)
[![Discord](https://dcbadge.limes.pink/api/server/hrgnETpsJA?style=flat)](https://discord.gg/hrgnETpsJA)


React Native bindings for HealthKit with full TypeScript and Promise support covering about any kind of data. Keeping TypeScript mappings as close as possible to HealthKit - both in regards to naming and serialization. This will make it easier to keep this library up-to-date with HealthKit as well as browsing [the official documentation](https://developer.apple.com/documentation/healthkit) (and if something - metadata properties for example - is not typed it will still be accessible).

| Data Types                  | Query | Save  | Subscribe | Examples                               |
| ----------------------------|:------|:------|:----------|:---------------------------------------|
| 100+ Quantity Types         | ✅    | ✅    | ✅       | Steps, energy burnt, blood glucose etc.. |
| 63 Category Types           | ✅    | ✅    | ✅       | Sleep analysis, mindful sessions etc.. |
| 75+ Workout Activity Types  | ✅    | ✅    | ✅       | Swimming, running, table tennis etc..  |
| Correlation Types           | ✅    | ✅    | ✅       | Food and blood pressure                |
| Document Types              | ✅    | ❌    | ✅       | [CDA documents](https://developer.apple.com/documentation/healthkit/hkcdadocument) exposed as Base64 data  |
| Clinical Records            | ✅    | ❌    | ✅       | Lab results, immunizations etc. as [FHIR](https://www.hl7.org/fhir/json.html) via [`@react-native-healthkit/health-records`](#clinical-records) |

### Disclaimer

This library is provided as-is without any warranty and is not affiliated with Apple in any way. The data might be incomplete or inaccurate.

## Installation

### Requirements

This version is built on Nitro v1, which is still in prerelease:

| | Minimum |
| --- | --- |
| React Native | 0.88, with the iOS app on Swift Package Manager (CocoaPods is not supported) |
| Expo | SDK 59 (in beta), with `"useCocoaPods": false`. SDK 58's SwiftPM preview is untested |
| iOS | 16.0 |
| Xcode | 27 (Swift 6.4) |
| `react-native-nitro-modules` and `nitro-core` | exactly `1.0.0-nightly.145.g8bde43445887` |

Your app's iOS deployment target has to be at least 16.0. The React Native template still sets 15.1; Expo SDK 59 already sets 16.4.

If you use an older React Native, CocoaPods or Expo SDK 57 or older, stay on version 16.

[`@react-native-healthkit/core`](packages/core) holds the code shared with [`@react-native-healthkit/health-records`](packages/health-records): types, config plugin building blocks and the `ReactNativeHealthkitCore` Swift package. It is a regular dependency pinned to an exact version, so your package manager installs the matching copy for you and React Native links it for you.

### Expo
Usage with Expo is possible - just keep in mind it will not work in Expo Go and [you'll need to roll your own Dev Client](https://docs.expo.dev/development/getting-started/). 

1. `yarn add @kingstinct/react-native-healthkit react-native-nitro-modules@1.0.0-nightly.145.g8bde43445887 nitro-core@1.0.0-nightly.145.g8bde43445887`
2. Update your app.json with the config plugin, and turn on Swift Package Manager. Expo SDK 59 only does that by itself for new projects.
```json
{
  "expo": {
    "ios": { "useCocoaPods": false },
    "plugins": ["@kingstinct/react-native-healthkit"]
  }
}
```
this will give you defaults that make the app build without any further configuration. If you want, you can override the defaults:
```json
{
  "expo": {
    "plugins": [
      ["@kingstinct/react-native-healthkit", {
        "NSHealthShareUsageDescription": "Your own custom usage description",
        "NSHealthUpdateUsageDescription": "Your own custom usage description",
        "background": true
      }]
    ]
  }
}
```
3. If the project used CocoaPods before, run `npx expo prebuild --clean`. It regenerates the `ios` directory, so skip it if you edit that by hand.
4. Build a new Dev Client

### Native or Expo Bare Workflow
1. `yarn add @kingstinct/react-native-healthkit react-native-nitro-modules@1.0.0-nightly.145.g8bde43445887 nitro-core@1.0.0-nightly.145.g8bde43445887`
2. Set the iOS deployment target of your app to 16.0 or later in Xcode.
3. `npx react-native spm`, or `npx react-native spm add --deintegrate` if the project still uses CocoaPods.
4. Set `NSHealthUpdateUsageDescription` and `NSHealthShareUsageDescription` in your `Info.plist` 
5. Enable the HealthKit capability for the project in Xcode.

## Usage

During runtime check and request permissions with `requestAuthorization`. Failing to request authorization, or requesting a permission you haven't requested yet, will result in the app crashing. This is easy to miss - for example by requesting authorization in the same component where you have a hook trying to fetch data right away.. :)

Some hook examples:
```TypeScript
import { useHealthkitAuthorization, saveQuantitySample } from '@kingstinct/react-native-healthkit';

const [authorizationStatus, requestAuthorization] = useHealthkitAuthorization(['HKQuantityTypeIdentifierBloodGlucose'])

// make sure that you've requested authorization before requesting data, otherwise your app will crash
import { useMostRecentQuantitySample, HKQuantityTypeIdentifier, useMostRecentCategorySample } from '@kingstinct/react-native-healthkit';

const mostRecentBloodGlucoseSample = useMostRecentQuantitySample('HKQuantityTypeIdentifierBloodGlucose')
const lastBodyFatSample = useMostRecentQuantitySample('HKQuantityTypeIdentifierBodyFatPercentage')
const lastMindfulSession = useMostRecentCategorySample('HKCategoryTypeIdentifierMindfulSession')
const lastWorkout = useMostRecentWorkout()
```

Some imperative examples:
```TypeScript
  import { isHealthDataAvailable, requestAuthorization, subscribeToChanges, saveQuantitySample, getMostRecentQuantitySample } from '@kingstinct/react-native-healthkit';

  const isAvailable = await isHealthDataAvailable();

  /* Read latest sample of any data */
  await requestAuthorization({ toRead: ['HKQuantityTypeIdentifierBodyFatPercentage'] }); // request read permission for bodyFatPercentage

  const { quantity, unit, startDate, endDate } = await getMostRecentQuantitySample('HKQuantityTypeIdentifierBodyFatPercentage'); // read latest sample
  
  console.log(quantity) // 17.5
  console.log(unit) // %

  await requestAuthorization({
    toRead: ['HKQuantityTypeIdentifierHeartRate']
  }); // request read permission for heart rate

  /* Subscribe to data (Make sure to request permissions before subscribing to changes) */
  const [hasRequestedAuthorization, setHasRequestedAuthorization] = useState(false);
  
  useEffect(() => {
    requestAuthorization(['HKQuantityTypeIdentifierHeartRate']).then(() => {
      setHasRequestedAuthorization(true);
    });
  }, []);
  
  useEffect(() => {
    if (hasRequestedAuthorization) {
      const unsubscribe = subscribeToChanges('HKQuantityTypeIdentifierHeartRate', () => {
        // refetch data as needed
      });

      return () => unsubscribe();
    }
  }, [hasRequestedAuthorization]);

  /* write data */
  await requestAuthorization({ toShare: ['HKQuantityTypeIdentifierInsulinDelivery'] }); // request write permission for insulin delivery

  saveQuantitySample(
      'HKQuantityTypeIdentifierInsulinDelivery',
      'IU',
      5.5,
      new Date(),
      new Date(),
      {
          // Metadata keys could be arbirtary string to store app-specific data.
          // To use built-in types from https://developer.apple.com/documentation/healthkit/samples/metadata_keys
          // you need to specify string values instead of variable names (by dropping MetadataKey from the name).
          HKInsulinDeliveryReason: HKInsulinDeliveryReason.basal,
      }
    );
```

### HealthKit Anchors
In 6.0 you can use HealthKit anchors to get changes and deleted items which is very useful for syncing. This is a breaking change - but a very easy one to handle that TypeScript should help you with. Most queries now return an object containing samples which is what was returned as only an array before. 

```newAnchor``` is a base64-encoded string returned from HealthKit that contain sync information.  After each successful sync, store the anchor for the next time your anchor query is called to only return the values that have changed.

```limit``` will indicate how many records to consider when sycning data, you can set this value to 0 indicate no limit.

Example:

```TypeScript
  const { newAnchor, samples, deletedSamples } = await queryQuantitySamplesWithAnchor('HKQuantityTypeIdentifierStepCount', {
    limit: 2,
  })

  const nextResult = await queryQuantitySamplesWithAnchor('HKQuantityTypeIdentifierStepCount', {
    limit: 2,
    anchor: newAnchor,
  })

  // etc..
```

### Memory considerations for workouts and other native objects

Workouts (and a few other results, like sources) are returned as *proxies*: native objects that keep the underlying `HKWorkout` alive so you can call follow-up functions such as `getWorkoutRoutes()`, `getStatistic()` or `getAllStatistics()` on them. The JavaScript garbage collector frees a proxy, and the HealthKit objects behind it, once it is no longer referenced. The library reports an estimate of each proxy's native size to the JS engine so it can schedule collections sensibly. Note that react-native-nitro-modules currently keeps a small fixed amount of bookkeeping (on the order of a hundred bytes) per native object it has handed to JS for the lifetime of the JS runtime, so memory will not return exactly to baseline even after collection. If you process large numbers of workouts in a loop you can release the HealthKit side eagerly by calling `dispose()` once you are done with a workout:

```TypeScript
const workouts = await queryWorkoutSamples({ limit: 0 })

for (const workout of workouts) {
  const routes = await workout.getWorkoutRoutes()
  // ... do something with the routes
  workout.dispose()
}
```

After `dispose()` the proxy can no longer be used - calling any function or reading any property on it will throw. If you need to keep the data around, call `toJSON()` first to get a plain object and store that instead of the proxy:

```TypeScript
const plainWorkouts = workouts.map((workout) => {
  const json = workout.toJSON()
  workout.dispose()
  return json
})
```

Other tips for keeping memory in check when working with large datasets:
- Query in chunks (for example per month, or with `limit` and anchors) instead of fetching everything at once.
- Prefer statistics queries (`queryStatisticsForQuantity`, `queryStatisticsCollectionForQuantity`) over fetching every sample when you only need aggregates.
- Keep plain data (from `toJSON()` or the sample queries) in React state rather than proxies.
- `sourceRevision.source` on samples and `sources` on statistics are plain objects, not proxies. To filter queries by a source, get a `SourceProxy` from `querySources()` and match it by `bundleIdentifier`.

## Community guides

- [Keeping an app in sync with Apple Health](https://nopitown.com/blog/syncing-health-kit-data-in-react-native) — Start with an initial import, then use HealthKit query anchors to fetch only what has changed since the last sync.

## Migration to 17.0.0

The JavaScript API is the same, but the native side moved to Nitro v1 and Swift Package Manager. See [Requirements](#requirements) before upgrading. Some behaviour at the edges changed:
- An invalid `Date` (`new Date(NaN)`) now rejects with an error that names the argument. It used to be read as an arbitrary date.
- Methods that return a Promise and take a date, a filter or metadata now reject when such an argument has the wrong type. They used to throw before returning a Promise. With `await` there is no difference; with `.catch()` the error now arrives there.
- `NaN`, `Infinity` and an invalid `Date` in metadata now reject when saving, at any depth, because metadata crosses to native as JSON. Should HealthKit hold such a value, it is read as `null`.
- A `Date` in metadata is saved as an ISO string.
- Some dates used to come back one millisecond early because of rounding. They no longer do.
- Native objects such as workouts and sources no longer have the `name` property Nitro used to add to them. The `name` of a source is unaffected.

## Migration to 9.0.0

There are a lot of under-the-hood changes in version 9.0.0, some of them are breaking (although I've tried to reduce it as much as possible).
- The library has been migrated to react-native-nitro-modules. This improves performance, type-safety and gets rid of a lot of boilerplate code that made it harder to maintain and add features to the library.
- Naming conventions have changed - most of the HK-prefixed stuff has been removed to avoid conflicts on the native side and also make the library more beautiful to look at. As an example the type previously called HKQuantityTypeIdentifier is now just QuantityTypeIdentifier.
- Fewer required params - for example calling `queryQuantitySamples('HKQuantityTypeIdentifierStepCount')` without arguments will simply return the last 20 samples.
- Flexible filters that map closer to the native constructs. For example this supports filtering by uuid, multiple uuids as well as on items related to a specific workout.
- `deleteObjects` replaces all previous deletion methods, using the new flexible filters.
- Workouts are returned as proxies containing not only data but also functions, for example `getWorkoutRoutes`.
- Object identifiers are now just strings (not enums), but more strictly typed for each use case.
- Units are now just strings. There's a `isQuantityCompatibleWithUnit()` helper function. Also, units are never required when querying, it always defaults to the users preferred unit.

## A note on Apple Documentation

We're striving to do as straight a mapping as possible to the Native Libraries. This means that in most cases the Apple Documentation makes sense. However, when it comes to the Healthkit [Metadata Keys](https://developer.apple.com/documentation/healthkit/samples/metadata_keys) the documentation doesn't actually reflect the serialized values. For example HKMetadataKeyExternalUUID in the documentation serializes to HKExternalUUID - which is what we use.

## Clinical Records

Clinical health records (allergies, conditions, immunizations, lab results, medications, procedures, vital signs, clinical notes and coverage) live in a separate package, [`@react-native-healthkit/health-records`](https://github.com/kingstinct/react-native-healthkit/tree/master/packages/health-records), so apps that don't need them avoid the extra entitlement and App Review scrutiny.

- Records are read-only and delivered as FHIR resources, with anchored queries, change subscriptions and background delivery.
- The app needs the HealthKit **Clinical Health Records** capability (`health-records` in `com.apple.developer.healthkit.access`) and an `NSHealthClinicalHealthRecordsShareUsageDescription`. Its Expo config plugin sets up both.
- Health Records are only available in supported regions and never on the simulator, so check `supportsHealthRecords()` before offering the feature.

```ts
import { supportsHealthRecords, requestAuthorization, queryClinicalRecords } from '@react-native-healthkit/health-records'

if (supportsHealthRecords()) {
  await requestAuthorization(['HKClinicalTypeIdentifierLabResultRecord'])
  const labResults = await queryClinicalRecords('HKClinicalTypeIdentifierLabResultRecord', { limit: 0 })
}
```

See the [health-records README](https://github.com/kingstinct/react-native-healthkit/blob/master/packages/health-records/README.md) for installation, configuration and the full API.

## Android alternatives

For a similar library for Android, check out [react-native-health-connect](https://github.com/matinzd/react-native-health-connect/) that works with the new Health Connect. For Google Fit [react-native-google-fit](https://www.npmjs.com/package/react-native-google-fit) seems to be the most popular option, and and another possible option is to work directly with the Google Fit REST API which I've some experience with.

## Contributing

See the [contributing guide](CONTRIBUTING.md) to learn how to contribute to the repository and the development workflow.

## Sponsorship and enterprise-grade support

If you're using @kingstinct/react-native-healthkit to build your production app [please consider funding its continued development](https://github.com/sponsors/Kingstinct). It helps us spend more time on keeping this library as good as it can be.

At Kingstinct we're also able to provide enterprise-grade support for this package, [find us here](https://kingstinct.com) or [drop an email](mailto:healthkit@kingstinct.com) for more information. Also feel free to join our [Discord community](https://discord.gg/hrgnETpsJA).

## License

MIT

