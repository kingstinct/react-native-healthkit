//
//  AnyMapConversion.swift
//  ReactNativeHealthkit
//
//  The only conversions between metadata and Nitro's untyped AnyMap.
//

import Foundation
import NitroModules
import ReactNativeHealthkitCore

// MARK: - To JS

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

// MARK: - From JS

func anyMapToDictionaryOptional(_ anyMap: AnyMap?) -> [String: Any]? {
  if let anyMap = anyMap {
    return anyMapToDictionary(anyMap)
  }
  return nil
}

func anyMapToDictionary(_ anyMap: AnyMap) -> [String: Any] {
  var dict = [String: Any]()
  anyMap.getAllKeys().forEach { key in
    dict[key] = getAnyMapValue(anyMap, key: key)
  }
  return dict
}

func getAnyMapValue(_ anyMap: AnyMap, key: String) -> Any? {
  if anyMap.isBool(key: key) {
    return anyMap.getBoolean(key: key)
  }
  if anyMap.isArray(key: key) {
    return anyMap.getArray(key: key)
  }
  if anyMap.isDouble(key: key) {
    return anyMap.getDouble(key: key)
  }
  if anyMap.isObject(key: key) {
    return anyMap.getObject(key: key)
  }
  if anyMap.isString(key: key) {
    return anyMap.getString(key: key)
  }
  if anyMap.isInt64(key: key) {
    return anyMap.getInt64(key: key)
  }
  if anyMap.isNull(key: key) {
    return nil
  }
  return nil
}
