#!/usr/bin/env bash
#
# Generates apps/example/ios and builds the app for the iOS Simulator. Used by
# CI and developers alike. Usage:
#
#   build-ios.sh [swiftpm|cocoapods]     (default: swiftpm)
#
# The app is the same for both; app.config.ts reads the choice. Set
# SIMULATOR_ID to build for one simulator instead of the generic destination.

set -euo pipefail

export IOS_DEPENDENCY_MANAGER="${1:-swiftpm}"
# CocoaPods crashes without a UTF-8 locale, and Expo's SwiftPM setup calls it too
# (`pod deintegrate`).
export LANG="${LANG:-en_US.UTF-8}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$APP_DIR"

# With CocoaPods the app is built through the workspace that `pod install`
# creates. With SwiftPM there is only the project.
case "$IOS_DEPENDENCY_MANAGER" in
  swiftpm) CONTAINER=(-project ios/RNHealthKit.xcodeproj) ;;
  cocoapods) CONTAINER=(-workspace ios/RNHealthKit.xcworkspace) ;;
  *)
    echo "Usage: $0 [swiftpm|cocoapods]" >&2
    exit 1
    ;;
esac

if [ -n "${SIMULATOR_ID:-}" ]; then
  DESTINATION="id=$SIMULATOR_ID"
else
  DESTINATION="generic/platform=iOS Simulator"
fi

# --clean: Expo refuses to switch an existing project between the two.
# --no-install: prebuild only warns when `pod install` fails, so run it here.
CI=1 bunx expo prebuild --platform ios --clean --no-install
if [ "$IOS_DEPENDENCY_MANAGER" = cocoapods ]; then
  (cd ios && pod install)
fi

# No -sdk flag: it would also apply to Expo's Swift macros, which have to be
# built for the Mac.
xcodebuild \
  -quiet \
  "${CONTAINER[@]}" \
  -scheme RNHealthKit \
  -configuration "${CONFIGURATION:-Debug}" \
  -destination "$DESTINATION" \
  ONLY_ACTIVE_ARCH=YES \
  COMPILER_INDEX_STORE_ENABLE=NO \
  DEBUG_INFORMATION_FORMAT=dwarf \
  build
