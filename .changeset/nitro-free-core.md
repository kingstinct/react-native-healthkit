---
"@react-native-healthkit/core": patch
"@kingstinct/react-native-healthkit": patch
"@react-native-healthkit/health-records": patch
---

Internal refactor with no API changes: the `ReactNativeHealthkitCore` pod no longer depends on NitroModules, and its Objective-C sources live in their own folder. This prepares for Swift Package Manager and Nitro v1. Native console warnings about failed lookups now print the actual error message instead of a generic one.
