require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "ReactNativeHealthkitCore"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported, :visionos => 1.0 }
  s.source       = { :git => "https://github.com/kingstinct/react-native-healthkit.git", :tag => "#{s.version}" }

  s.source_files = [
    # Implementation (Swift)
    "ios/**/*.{swift}",
    # Objective-C exception catching and the launch hook. Kept in ios/ObjC, apart
    # from the Swift sources, because SwiftPM can't mix languages in one target.
    "ios/**/*.{m,mm}",
  ]

  # The Objective-C exception helpers are only used by this pod's own Swift (see
  # Exceptions.swift). Keeping them private keeps them out of the generated
  # umbrella header, which dependents could otherwise not resolve when they
  # import this module.
  s.private_header_files = "ios/**/*.h"

  # Plain Swift and Objective-C: no Nitro, no C++ interop, no React Native. The
  # packages that depend on this pod do the bridging.
  s.pod_target_xcconfig = {
    # Makes ios/ObjC/module.modulemap (ReactNativeHealthkitCore_Private) importable from Swift
    "SWIFT_INCLUDE_PATHS" => "$(inherited) $(PODS_TARGET_SRCROOT)/ios/ObjC",
    # Lets the dependent pods import this one as a module
    "DEFINES_MODULE" => "YES",
  }

  s.frameworks = "HealthKit", "UIKit"
end
