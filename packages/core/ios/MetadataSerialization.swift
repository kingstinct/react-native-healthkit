//
//  MetadataSerialization.swift
//  ReactNativeHealthkitCore
//
//  Converts HealthKit metadata dictionaries into plain Swift values. Each
//  package turns those into its bridge's untyped map (see AnyMapConversion.swift).
//

import Foundation
import HealthKit

private let metadataDateFormatter: ISO8601DateFormatter = {
  let formatter = ISO8601DateFormatter()
  formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  return formatter
}()

/// A metadata value that can cross the bridge.
public indirect enum MetadataValue: Equatable, Sendable {
  case null
  case bool(Bool)
  case number(Double)
  case int64(Int64)
  case string(String)
  case array([MetadataValue])
  case object([String: MetadataValue])
}

/// Package-specific knowledge about metadata values.
public struct MetadataSerializationOptions {
  /// NSNumber values under these keys are booleans even when stored as 0/1.
  public var isBooleanKey: (String) -> Bool
  /// NSNumber values under these keys are numbers even when stored as CFBoolean.
  public var isNumericKey: (String) -> Bool
  /// How to represent an `HKQuantity` value; nil drops the key.
  public var serializeQuantity: (HKQuantity) -> MetadataValue?

  public init(
    isBooleanKey: @escaping (String) -> Bool = { _ in false },
    isNumericKey: @escaping (String) -> Bool = { _ in false },
    serializeQuantity: @escaping (HKQuantity) -> MetadataValue? = { .string($0.description) }
  ) {
    self.isBooleanKey = isBooleanKey
    self.isNumericKey = isNumericKey
    self.serializeQuantity = serializeQuantity
  }

  public static let `default` = MetadataSerializationOptions()
}

public func serializeMetadata(
  _ metadata: [String: Any]?, options: MetadataSerializationOptions
) -> [String: MetadataValue] {
  var serialized = [String: MetadataValue]()
  guard let metadata = metadata else {
    return serialized
  }

  for (key, value) in metadata {
    if let number = value as? NSNumber {
      if options.isBooleanKey(key) {
        serialized[key] = .bool(number.boolValue)
      } else if options.isNumericKey(key) {
        serialized[key] = .number(number.doubleValue)
      } else if CFGetTypeID(number) == CFBooleanGetTypeID() {
        serialized[key] = .bool(number.boolValue)
      } else {
        serialized[key] = .number(number.doubleValue)
      }
      continue
    }

    if let string = value as? String {
      serialized[key] = .string(string)
      continue
    }

    if let date = value as? Date {
      serialized[key] = .string(metadataDateFormatter.string(from: date))
      continue
    }

    if let quantity = value as? HKQuantity {
      if let quantityValue = options.serializeQuantity(quantity) {
        serialized[key] = quantityValue
      }
      continue
    }

    if let dict = value as? [String: MetadataValue] {
      serialized[key] = .object(dict)
      continue
    }

    logWarningOnce(
      key: "serializeMetadata.unsupported.\(key)",
      """
      serializeMetadata: dropping metadata key \(key), unsupported value type \
      \(Swift.type(of: value)). Further samples carrying this key are dropped silently.
      """)
  }

  return serialized
}

public func serializeOperatingSystemVersion(_ version: OperatingSystemVersion) -> String {
  return "\(version.majorVersion).\(version.minorVersion).\(version.patchVersion)"
}
