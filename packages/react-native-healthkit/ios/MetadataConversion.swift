//
//  MetadataConversion.swift
//  ReactNativeHealthkit
//
//  Metadata to and from Nitro's JSON type. What the JSON holds is decided in
//  ReactNativeHealthkitCore's WireConversion.swift.
//

import Foundation
import HealthKit
import NitroModules
import ReactNativeHealthkitCore

private let metadataSerializationOptions = MetadataSerializationOptions(
  isBooleanKey: isKnownBooleanMetadataKey,
  isNumericKey: isKnownNumericMetadataKey,
  serializeQuantity: { quantity in
    if let serialized = serializeUnknownQuantity(quantity: quantity) {
      return .object(serialized)
    }
    return nil
  }
)

func serializeMetadataValues(_ metadata: [String: Any]?) -> [String: MetadataValue] {
  return ReactNativeHealthkitCore.serializeMetadata(
    metadata, options: metadataSerializationOptions)
}

func serializeMetadata(_ metadata: [String: Any]?) -> AnyJSON {
  return AnyJSON(data: metadataToJSON(serializeMetadataValues(metadata)))
}

/// Metadata from JS as HealthKit takes it; nil if there is none.
func deserializeMetadata(_ metadata: AnyJSON?) throws -> [String: Any]? {
  return try metadata.flatMap { try metadataFromJSON($0.data) }
}
