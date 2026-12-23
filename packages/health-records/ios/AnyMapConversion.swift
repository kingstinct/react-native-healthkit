//
//  AnyMapConversion.swift
//  ReactNativeHealthkitHealthRecords
//
//  The only conversion from metadata to Nitro's untyped AnyMap.
//

import Foundation
import NitroModules
import ReactNativeHealthkitCore

extension MetadataValue {
  var anyValue: AnyValue {
    switch self {
    case .null:
      return .null
    case .bool(let bool):
      return .bool(bool)
    case .number(let number):
      return .number(number)
    case .int64(let int64):
      return .int64(int64)
    case .string(let string):
      return .string(string)
    case .array(let array):
      return .array(array.map { $0.anyValue })
    case .object(let object):
      return .object(object.mapValues { $0.anyValue })
    }
  }
}

func anyMapFromMetadata(_ metadata: [String: MetadataValue]) -> AnyMap {
  let map = AnyMap()
  for (key, value) in metadata {
    switch value.anyValue {
    case .null:
      map.setNull(key: key)
    case .bool(let bool):
      map.setBoolean(key: key, value: bool)
    case .number(let number):
      map.setDouble(key: key, value: number)
    case .int64(let int64):
      map.setInt64(key: key, value: int64)
    case .string(let string):
      map.setString(key: key, value: string)
    case .array(let array):
      map.setArray(key: key, value: array)
    case .object(let object):
      map.setObject(key: key, value: object)
    }
  }
  return map
}
