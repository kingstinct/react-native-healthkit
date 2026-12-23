//
//  WireConversion.swift
//  ReactNativeHealthkitCore
//
//  How dates and metadata cross to JS: dates as epoch milliseconds, metadata as
//  JSON text. The other end is packages/core/src/wire.
//

import Foundation

// MARK: - Dates

extension Date {
  public init(epochMilliseconds: Double) {
    self.init(timeIntervalSince1970: epochMilliseconds / 1000)
  }

  /// Snapped to whole microseconds. JS truncates to milliseconds, and without
  /// this a date saved as `.123` can come back as `.122`, because
  /// `timeIntervalSince1970 * 1000` lands just below the integer.
  public var epochMilliseconds: Double {
    return (timeIntervalSince1970 * 1_000_000).rounded() / 1000
  }
}

// MARK: - Metadata

extension MetadataValue {
  /// The value as `JSONSerialization` expects it.
  fileprivate func jsonObject(key: String) -> Any {
    switch self {
    case .null:
      return NSNull()
    case .bool(let bool):
      return NSNumber(value: bool)
    case .number(let number):
      guard number.isFinite else {
        logWarningOnce(
          key: "metadataToJSON.nonFinite.\(key)",
          "metadata key \(key) is \(number), which JSON can't represent. It is null in JS.")
        return NSNull()
      }
      return NSNumber(value: number)
    case .int64(let int64):
      return NSNumber(value: int64)
    case .string(let string):
      return string
    case .array(let array):
      return array.map { $0.jsonObject(key: key) }
    case .object(let object):
      return object.mapValues { $0.jsonObject(key: key) }
    }
  }
}

private let emptyJSONObject = Data("{}".utf8)

/// JSON has no NaN or Infinity; such a number becomes `null`, with a warning.
public func metadataToJSON(_ metadata: [String: MetadataValue]) -> Data {
  if metadata.isEmpty {
    return emptyJSONObject
  }

  let object = metadata.reduce(into: [String: Any]()) { result, entry in
    result[entry.key] = entry.value.jsonObject(key: entry.key)
  }

  do {
    return try JSONSerialization.data(withJSONObject: object)
  } catch {
    logWarning("metadataToJSON: \(error.localizedDescription)")
    return emptyJSONObject
  }
}

/// Parses metadata from JS into the values HealthKit takes. Returns nil for
/// JSON `null`, which is how JS says there is no metadata.
///
/// Keys with a `null` value are left out: HealthKit has no null.
public func metadataFromJSON(_ json: Data) throws -> [String: Any]? {
  let value = try JSONSerialization.jsonObject(with: json, options: .fragmentsAllowed)
  if value is NSNull {
    return nil
  }
  guard let dictionary = value as? [String: Any] else {
    throw makeRuntimeError("metadata must be an object")
  }
  return dictionary.compactMapValues(healthKitValue)
}

/// `JSONSerialization` returns booleans and numbers both as `NSNumber`, and
/// whole numbers as integers. JS has only booleans and doubles, so hand
/// HealthKit exactly those.
private func healthKitValue(_ value: Any) -> Any? {
  switch value {
  case is NSNull:
    return nil
  case let number as NSNumber:
    return CFGetTypeID(number) == CFBooleanGetTypeID() ? number.boolValue : number.doubleValue
  case let array as [Any]:
    return array.compactMap(healthKitValue)
  case let object as [String: Any]:
    return object.compactMapValues(healthKitValue)
  default:
    return value
  }
}
