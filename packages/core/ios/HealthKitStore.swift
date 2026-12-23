//
//  HealthKitStore.swift
//  ReactNativeHealthkitCore
//
//  The HKHealthStore shared by every package built on this core, plus the
//  error and logging helpers each package wraps with its own log prefix.
//

import Foundation
import HealthKit

/// One store for all packages. HKHealthStore instances are interchangeable, and
/// sharing one keeps authorization, queries and background delivery together.
public let healthStore = HKHealthStore()

public let coreLogPrefix = "[react-native-healthkit]"

/// An error whose message reaches JS as is.
///
/// Nitro turns a Swift error into a JS one with `String(describing: error)`
/// (`Error.toCpp()`), for synchronous throws and rejected promises alike, so
/// `description` has to be exactly the text JS should see, prefix included.
/// `localizedDescription` leaves the prefix out, since the log helpers add it.
public struct HealthKitCoreError: LocalizedError, CustomStringConvertible {
  public let message: String
  public let prefix: String

  public init(_ message: String, prefix: String = coreLogPrefix) {
    self.message = message
    self.prefix = prefix
  }

  public var description: String { "\(prefix) \(message)" }
  public var errorDescription: String? { message }
}

public func makeRuntimeError(_ message: String, prefix: String = coreLogPrefix) -> Error {
  return HealthKitCoreError(message, prefix: prefix)
}

public func logWarning(_ message: String, prefix: String = coreLogPrefix) {
  print("\(prefix) \(message)")
}

private let warnedOnceLock = NSLock()
private nonisolated(unsafe) var warnedOnceKeys = Set<String>()

/// Logs `message` the first time it is called with `key`, then stays quiet for
/// the rest of the process. For conditions that recur per sample, where warning
/// every time would flood the console (and the background-delivery window) but
/// warning never would hide a real data problem.
public func logWarningOnce(key: String, _ message: String, prefix: String = coreLogPrefix) {
  warnedOnceLock.lock()
  let isFirst = warnedOnceKeys.insert(key).inserted
  warnedOnceLock.unlock()

  guard isFirst else { return }
  print("\(prefix) \(message)")
}

public func initializeUUID(_ uuidString: String) throws -> UUID {
  if let uuid = UUID(uuidString: uuidString) {
    return uuid
  }

  throw makeRuntimeError("Got invalid UUID: \(uuidString)")
}
