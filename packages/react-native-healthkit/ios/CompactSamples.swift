import HealthKit
import NitroModules
import ReactNativeHealthkitCore

// Resolve and validate the unit once, before reading any samples.
private struct CompactProjection {
  let type: HKSampleType
  let unit: HKUnit?
  let fields: CompactFields?

  init(identifier: String, requestedUnit: String?, fields: CompactFields?) async throws {
    self.fields = fields
    if identifier.hasPrefix("HKQuantityTypeIdentifier") {
      guard let requestedUnit else {
        throw runtimeErrorWithPrefix("Compact quantity queries require a unit")
      }
      let quantity = try initializeQuantityType(identifier)
      type = quantity
      unit = try await getUnitToUse(unitOverride: requestedUnit, quantityType: quantity)
    } else {
      guard requestedUnit == nil else {
        throw runtimeErrorWithPrefix("Category queries do not accept a unit")
      }
      type = try initializeCategoryType(identifier)
      unit = nil
    }
  }

  func project(_ sample: HKSample) throws -> CompactSample {
    let value: Double
    if let quantity = sample as? HKQuantitySample, let unit {
      value = quantity.quantity.doubleValue(for: unit)
    } else if let category = sample as? HKCategorySample {
      value = Double(category.value)
    } else {
      throw runtimeErrorWithPrefix("Unexpected sample type: \(sample.sampleType.identifier)")
    }
    return CompactSample(
      uuid: sample.uuid.uuidString, startDate: sample.startDate, endDate: sample.endDate,
      value: value,
      source: fields?.source == true ? serializeSourceStruct(sample.sourceRevision.source) : nil,
      device: fields?.device == true ? serializeDevice(hkDevice: sample.device) : nil,
      metadata: fields?.metadata == true ? serializeMetadata(sample.metadata) : nil
    )
  }
}

extension CoreModule {
  func queryCompactSamples(
    identifier: String, options: QueryOptionsWithSortOrderAndStringUnit, fields: CompactFields?
  ) -> Promise<[CompactSample]> {
    return Promise.async {
      let projection = try await CompactProjection(
        identifier: identifier, requestedUnit: options.unit, fields: fields)
      let samples = try await sampleQueryAsync(
        sampleType: projection.type, limit: options.limit,
        predicate: createPredicateForSamples(options.filter),
        sortDescriptors: getSortDescriptors(ascending: options.ascending))
      return try samples.map(projection.project)
    }
  }

  func queryCompactSamplesWithAnchor(
    identifier: String, options: QueryOptionsWithAnchorAndStringUnit, fields: CompactFields?
  ) -> Promise<CompactPage> {
    return Promise.async {
      let projection = try await CompactProjection(
        identifier: identifier, requestedUnit: options.unit, fields: fields)
      let page = try await sampleAnchoredQueryAsync(
        sampleType: projection.type, limit: options.limit, queryAnchor: options.anchor,
        predicate: createPredicateForSamples(options.filter))
      return CompactPage(
        samples: try page.samples.map(projection.project),
        deletedSamples: page.deletedSamples, newAnchor: page.newAnchor)
    }
  }
}
