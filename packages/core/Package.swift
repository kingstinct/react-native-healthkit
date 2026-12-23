// swift-tools-version: 6.2

import PackageDescription

// React Native's autolinking links this package at
// build/generated/autolinking/libs/ReactNativeHealthkitCore. The packages built
// on it refer to it as the sibling `../ReactNativeHealthkitCore`.
let package = Package(
  name: "ReactNativeHealthkitCore",
  platforms: [.iOS(.v16), .visionOS(.v1)],
  products: [
    .library(
      name: "ReactNativeHealthkitCore",
      targets: ["ReactNativeHealthkitCore", "ReactNativeHealthkitCore_Private"]
    )
  ],
  targets: [
    // Objective-C exception catching and the launch hook. A separate target,
    // because SwiftPM can't mix languages in one.
    .target(
      name: "ReactNativeHealthkitCore_Private",
      path: "ios/ObjC",
      publicHeadersPath: ".",
      linkerSettings: [.linkedFramework("HealthKit"), .linkedFramework("UIKit")]
    ),
    // Plain Swift: no Nitro, no C++ interop, no React Native.
    .target(
      name: "ReactNativeHealthkitCore",
      dependencies: ["ReactNativeHealthkitCore_Private"],
      path: "ios",
      exclude: ["ObjC"],
      swiftSettings: [.swiftLanguageMode(.v5)],
      linkerSettings: [.linkedFramework("HealthKit"), .linkedFramework("UIKit")]
    ),
  ]
)
