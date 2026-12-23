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
  switch try JSONDecoder().decode(MetadataValue.self, from: json) {
  case .null:
    return nil
  case .object(let object):
    return object.compactMapValues(\.healthKitValue)
  default:
    throw makeRuntimeError("metadata must be an object")
  }
}

/// Decoded with `JSONDecoder` because `JSONSerialization` is off by an ulp for
/// many doubles. The decoder is strict about types: a JSON boolean is never a
/// number, or the other way around. JS has only doubles, so numbers are doubles.
extension MetadataValue: Decodable {
  public init(from decoder: any Decoder) throws {
    let container = try decoder.singleValueContainer()
    if container.decodeNil() {
      self = .null
    } else if let string = try? container.decode(String.self) {
      self = .string(string)
    } else if let bool = try? container.decode(Bool.self) {
      self = .bool(bool)
    } else if let number = try? container.decode(Double.self) {
      self = .number(number)
    } else if let array = try? container.decode([MetadataValue].self) {
      self = .array(array)
    } else {
      self = .object(try container.decode([String: MetadataValue].self))
    }
  }

  fileprivate var healthKitValue: Any? {
    switch self {
    case .null:
      return nil
    case .bool(let bool):
      return bool
    case .number(let number):
      return number
    case .int64(let int64):
      return int64
    case .string(let string):
      return string
    case .array(let array):
      return array.compactMap(\.healthKitValue)
    case .object(let object):
      return object.compactMapValues(\.healthKitValue)
    }
  }
}
