# Codegen and build troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| TS or nitrogen can't resolve `@react-native-healthkit/core` types; `Cannot find module '@react-native-healthkit/core'` | Core's `lib/` isn't built | `bun run build:core` (or `bun install`, which runs it) |
| nitrogen: `Anonymous objects cannot be represented in C++` for metadata | `metadata?: AnyJSON`; the optional union is flattened | Make it required: `metadata: AnyJSON`, and send `null` for none |
| nitrogen: `Date` can't be represented | A public type is used where a wire type is needed | Add a wire type in `src/wire/types.ts` |
| nitrogen: `HybridObject declaration merging is not supported` | Interface merged with the spec class | Declare the members in the class |
| `Hybrid<X>Spec` has no member / protocol conformance errors after editing a spec | Stale `nitrogen/generated` | `bun codegen:<pkg>` (it `rm -rf`s `nitrogen/generated` first), then `npx react-native spm` in the app |
| Swift: `argument 'x' must precede argument 'y'` in a struct initializer | The field order of the type changed; a type's own fields come first, then those of what it extends, in order | Reorder the arguments. Use `Without`, not `Omit`, in wire types: the order of `Omit` depends on unrelated code |
| At runtime `NitroModules.getHybridClass('…')` fails | The native module isn't linked, or nitro-core was imported before Nitro was installed | Run `npx react-native spm` and rebuild. `src/modules.ts` must import `react-native-nitro-modules` first |
| Xcode: `requires minimum platform version 16.0 … but this target supports 15.1` | The app's deployment target | Raise it to 16.0, then run `npx react-native spm` |
| SwiftPM can't find `../ReactNativeHealthkitCore` | The package was resolved outside an app | `Package.swift` only resolves under React Native's `build/generated/autolinking/libs`. Build it through an app |
| Expo prebuild ignores plugin changes | `app.plugin.js` is gitignored build output | `bun run build:plugins` (root), then `expo prebuild --clean` |
| Example app: `Unable to resolve module dependency: 'SwiftSyntax'` in `ExpoModulesMacrosCore` | `xcodebuild -sdk iphonesimulator` also applies to Expo's macros | Use `-destination` only, as `apps/example/scripts/build-ios.sh` does |
| Example app: `The NitroModules pod failed to validate … spec is empty` | Nitro v1 has no CocoaPods support yet | Use SwiftPM; see [verify-and-release.md](verify-and-release.md) |
| `app.plugin.js` missing on pack or publish | `prepack` guard | `bun run build:plugin` in the package |
| Swift: a new HealthKit symbol is not found | SDK newer than the installed Xcode | Wrap it in `#if compiler(>=X)` plus `#available` |
| `check:generated` diff in CI but not locally | Generated with an older SDK locally | Regenerate with the Xcode version CI uses for `verify-generated` (newest) |
| Swift: `cannot use protocol … in a public … conformance; 'ReactNativeHealthkitCore' was not imported publicly` | Generated targets enable `InternalImportsByDefault` | `public import ReactNativeHealthkitCore` in that file |
| `bun test` hangs | Bun can't parse the decorators in `*.nitro.ts` | Mock the spec in `src/test-setup.ts` |
| Biome: `Decorators are not valid here` in `*.nitro.ts` | Biome doesn't support decorators on `declare class` yet, which Nitro v1 requires | Known; none of our making |
| Hook tests fail with `undefined is not a function` for a new native method | `mockModule` in `src/test-setup.ts` lacks it | Add a `jest.fn()` for it |
| App crashes on querying a type that works in the example | Missing `requestAuthorization`, or the type isn't available on that iOS version | Request auth first; gate with `isObjectTypeAvailable` |

Reset everything as a last resort: `bun run reinstall`, then `bun codegen`.
