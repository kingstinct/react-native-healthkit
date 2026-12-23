import type { ConfigContext, ExpoConfig } from 'expo/config'

/**
 * Everything static is in app.json. This only picks how the generated iOS
 * project gets its native dependencies, so one app covers both.
 * `scripts/build-ios.sh` sets the variable.
 */
const manager = process.env.IOS_DEPENDENCY_MANAGER || 'swiftpm'

if (manager !== 'swiftpm' && manager !== 'cocoapods') {
  throw new Error(
    `IOS_DEPENDENCY_MANAGER must be 'swiftpm' or 'cocoapods', got '${manager}'`,
  )
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: {
    ...config.ios,
    // Expo SDK 59 uses SwiftPM only when this is explicitly false.
    useCocoaPods: manager === 'cocoapods',
  },
})
