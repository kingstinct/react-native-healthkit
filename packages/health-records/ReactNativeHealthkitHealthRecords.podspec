require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

# Discovery metadata only: the React Native CLI needs a podspec to find iOS
# dependencies. The sources and dependencies are built through Package.swift.
# Nitro v1 has no CocoaPods support, so there is nothing to build here.
Pod::Spec.new do |s|
  s.name         = "ReactNativeHealthkitHealthRecords"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]
  s.source       = { :git => "https://github.com/kingstinct/react-native-healthkit.git", :tag => "#{s.version}" }

  s.ios.deployment_target = "16.0"
  s.visionos.deployment_target = "1.0"
end
