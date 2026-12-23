require "json"
require "pathname"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

# Resolved like Node resolves the dependency, so monorepo and node_modules layouts both work.
core_objc_dir = Pathname.new(File.join(File.dirname(`node --print "require.resolve('@react-native-healthkit/core/package.json', { paths: ['#{__dir__}'] })"`.strip), "ios", "ObjC"))
  .relative_path_from(Pathname.new(__dir__)).to_s

Pod::Spec.new do |s|
  s.name         = "ReactNativeHealthkit"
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
        # Implementation (C++ objects)
    "cpp/**/*.{hpp,cpp}",
  ]

  s.pod_target_xcconfig = {
    # C++ compiler flags, mainly for folly.
    "GCC_PREPROCESSOR_DEFINITIONS" => "$(inherited) FOLLY_NO_CONFIG FOLLY_CFG_NO_COROUTINES",
    # Allow importing Objective-C headers in Swift without bridging header
    "CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES" => "YES",
    # Core's `internal import ReactNativeHealthkitCore_Private` must resolve here too (explicit module builds).
    "SWIFT_INCLUDE_PATHS" => "$(inherited) \"$(PODS_TARGET_SRCROOT)/#{core_objc_dir}\""
  }

  load 'nitrogen/generated/ios/ReactNativeHealthkit+autolinking.rb'
  add_nitrogen_files(s)


  # Workaround for Swift 6.2 (Xcode 26): shared_ptr lost automatic CxxConvertibleToBool conformance,
  # causing nitrogen-generated Bool(fromCxx:) calls to fail. Replace with use_count() > 0.
  # This can be removed once nitrogen fixes the codegen template upstream.
  s.script_phase = {
    :name => '[ReactNativeHealthkit] Fix Swift 6.2 CxxConvertibleToBool',
    :script => "perl -i -pe 's/Bool\\(fromCxx: cachedCxxPart\\)/cachedCxxPart.use_count() > 0/g' \"${PODS_TARGET_SRCROOT}/nitrogen/generated/ios/swift/\"*Spec_cxx.swift 2>/dev/null || true",
    :execution_position => :before_compile,
  }

  # The three packages are released in lockstep on a single version (changesets
  # `fixed`), so the only combination this pod is ever built and tested against
  # is a core of the exact same version. Requiring that here turns a mismatch --
  # including a mixed-version family, e.g. this pod at 16.0.0 next to its
  # sibling at 16.1.0 -- into a `pod install` version conflict naming both pods,
  # instead of a Swift compile error inside Pods or a runtime surprise. Core's
  # Swift surface is internal to these packages and is not semver-managed, so a
  # same-major requirement would not be enough.
  s.dependency 'ReactNativeHealthkitCore', s.version.to_s
  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  install_modules_dependencies(s)
end
