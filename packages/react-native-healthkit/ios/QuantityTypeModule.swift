import HealthKit
import NitroModules
import ReactNativeHealthkitCore

/// `from` and `to` are epoch milliseconds, as they came from JS.
func emptyStatisticsResponse(from: Double?, to: Double?) -> QueryStatisticsResponse {
  return QueryStatisticsResponse(
    mostRecentQuantityDateInterval: nil,
    startDate: from,
    endDate: to,
    averageQuantity: nil,
    maximumQuantity: nil,
    minimumQuantity: nil,
    sumQuantity: nil,
    mostRecentQuantity: nil,
    duration: nil,
    sources: []
  )
}

func queryStatisticsForQuantityInternal(
  quantityType: HKQuantityType,
  statistics: [StatisticsOptions],
  options: StatisticsQueryOptionsWithStringUnit?
) async throws -> HKStatistics? {
  let predicate = createPredicateForSamples(options?.filter)

  return try await withCheckedThrowingContinuation { continuation in
    let query = HKStatisticsQuery.init(
      quantityType: quantityType,
      quantitySamplePredicate: predicate,
      options: buildStatisticsOptions(statistics: statistics, quantityType: quantityType)
    ) { (_, stats: HKStatistics?, error: Error?) in
      DispatchQueue.main.async {
        if let error = error {
          return handleHKNoDataOrThrow(error: error, continuation: continuation, noDataFallback: {
            return nil
          })
        }

        if let stats = stats {
          return continuation.resume(returning: stats)
        } else {
          return continuation.resume(
            throwing: runtimeErrorWithPrefix(
              "queryStatisticsForQuantityInternal: unexpected empty response"))
        }

      }
    }

    healthStore.execute(query)
  }
}

func serializeStatistics(gottenStats: HKStatistics, unit: HKUnit) -> QueryStatisticsResponse {
  let sources = gottenStats.sources?.map { source in
    return serializeSourceStruct(source)
  } ?? []

  var averageQuantity: Quantity?
  if let quantity = gottenStats.averageQuantity()?.doubleValue(for: unit) {
    averageQuantity = Quantity(
      unit: unit.unitString,
      quantity: quantity
    )
  }
  var maximumQuantity: Quantity?
  if let quantity = gottenStats.maximumQuantity()?.doubleValue(for: unit) {
    maximumQuantity = Quantity(
      unit: unit.unitString,
      quantity: quantity
    )
  }
  var minimumQuantity: Quantity?
  if let quantity = gottenStats.minimumQuantity()?.doubleValue(for: unit) {
    minimumQuantity = Quantity(
      unit: unit.unitString,
      quantity: quantity
    )
  }
  var sumQuantity: Quantity?
  if let quantity = gottenStats.sumQuantity()?.doubleValue(for: unit) {
    sumQuantity = Quantity(
      unit: unit.unitString,
      quantity: quantity
    )
  }

  var mostRecentQuantity: Quantity?
  if let quantity = gottenStats.mostRecentQuantity()?.doubleValue(for: unit) {
    mostRecentQuantity = Quantity(
      unit: unit.unitString,
      quantity: quantity
    )
  }
  var mostRecentQuantityDateInterval: QuantityDateInterval?
  if let mostRecentDateInterval = gottenStats.mostRecentQuantityDateInterval() {
    mostRecentQuantityDateInterval = QuantityDateInterval(
      from: mostRecentDateInterval.start.epochMilliseconds,
      to: mostRecentDateInterval.end.epochMilliseconds
    )
  }

  var duration: Quantity?
  let durationUnit = HKUnit.second()
  if let quantity = gottenStats.duration()?.doubleValue(for: durationUnit) {
    duration = Quantity(
      unit: durationUnit.unitString,
      quantity: quantity
    )
  }

  return QueryStatisticsResponse(
    mostRecentQuantityDateInterval: mostRecentQuantityDateInterval,
    startDate: gottenStats.startDate.epochMilliseconds,
    endDate: gottenStats.endDate.epochMilliseconds,
    averageQuantity: averageQuantity,
    maximumQuantity: maximumQuantity,
    minimumQuantity: minimumQuantity,
    sumQuantity: sumQuantity,
    mostRecentQuantity: mostRecentQuantity,
    duration: duration,
    sources: sources
  )
}

func queryStatisticsCollectionForQuantityInternal(
  quantityType: HKQuantityType,
  statistics: [StatisticsOptions],
  anchorDate: Date,
  intervalComponents: IntervalComponents,
  options: StatisticsQueryOptionsWithStringUnit?
) async throws -> HKStatisticsCollection? {
  let predicate = createPredicateForSamples(options?.filter)

  // Create date components from interval
  var dateComponents = DateComponents()
  if let minute = intervalComponents.minute {
    dateComponents.minute = Int(minute)
  }
  if let hour = intervalComponents.hour {
    dateComponents.hour = Int(hour)
  }
  if let day = intervalComponents.day {
    dateComponents.day = Int(day)
  }
  if let month = intervalComponents.month {
    dateComponents.month = Int(month)
  }
  if let year = intervalComponents.year {
    dateComponents.year = Int(year)
  }

  // Build statistics options
  let opts = buildStatisticsOptions(statistics: statistics, quantityType: quantityType)

  return try await withCheckedThrowingContinuation { continuation in
    let query = HKStatisticsCollectionQuery.init(
      quantityType: quantityType,
      quantitySamplePredicate: predicate,
      options: opts,
      anchorDate: anchorDate,
      intervalComponents: dateComponents
    )

    query.initialResultsHandler = { (_, results: HKStatisticsCollection?, error: Error?) in
      DispatchQueue.main.async {
        if let error = error {
          return handleHKNoDataOrThrow(error: error, continuation: continuation, noDataFallback: {
            return nil
          })
        }

        guard let statistics = results else {
          return continuation.resume(throwing: runtimeErrorWithPrefix("queryStatisticsCollectionForQuantityInternal: unexpected empty results"))
        }

        return continuation.resume(returning: statistics)
      }
    }

    healthStore.execute(query)
  }
}

func serializeStatisticsPerSource(gottenStats: HKStatistics, unit: HKUnit)
  -> [QueryStatisticsResponseFromSingleSource] {
  if let sources = gottenStats.sources {
    return sources.map { source in
      var averageQuantity: Quantity?
      if let quantity = gottenStats.averageQuantity(for: source)?.doubleValue(for: unit) {
        averageQuantity = Quantity(
          unit: unit.unitString,
          quantity: quantity
        )
      }

      var maximumQuantity: Quantity?
      if let quantity = gottenStats.maximumQuantity(for: source)?.doubleValue(for: unit) {
        maximumQuantity = Quantity(
          unit: unit.unitString,
          quantity: quantity
        )
      }

      var minimumQuantity: Quantity?
      if let quantity = gottenStats.minimumQuantity(for: source)?.doubleValue(for: unit) {
        minimumQuantity = Quantity(
          unit: unit.unitString,
          quantity: quantity
        )
      }

      var sumQuantity: Quantity?
      if let quantity = gottenStats.sumQuantity(for: source)?.doubleValue(for: unit) {
        sumQuantity = Quantity(
          unit: unit.unitString,
          quantity: quantity
        )
      }

      var mostRecentQuantity: Quantity?
      if let quantity = gottenStats.mostRecentQuantity(for: source)?.doubleValue(for: unit) {
        mostRecentQuantity = Quantity(
          unit: unit.unitString,
          quantity: quantity
        )
      }

      var mostRecentQuantityDateInterval: QuantityDateInterval?
      if let mostRecentDateInterval = gottenStats.mostRecentQuantityDateInterval(for: source) {
        mostRecentQuantityDateInterval = QuantityDateInterval(
          from: mostRecentDateInterval.start.epochMilliseconds,
          to: mostRecentDateInterval.end.epochMilliseconds
        )
      }

      var duration: Quantity?
      let durationUnit = HKUnit.second()
      if let quantity = gottenStats.duration(for: source)?.doubleValue(for: durationUnit) {
        duration = Quantity(
          unit: durationUnit.unitString,
          quantity: quantity
        )
      }

      return QueryStatisticsResponseFromSingleSource(
        mostRecentQuantityDateInterval: mostRecentQuantityDateInterval,
        startDate: gottenStats.startDate.epochMilliseconds,
        endDate: gottenStats.endDate.epochMilliseconds,
        source: serializeSourceStruct(source),
        duration: duration,
        averageQuantity: averageQuantity,
        maximumQuantity: maximumQuantity,
        minimumQuantity: minimumQuantity,
        sumQuantity: sumQuantity,
        mostRecentQuantity: mostRecentQuantity
      )
    }
  }
  return []
}

/// Handles HealthKit's `errorNoData` by resuming the continuation with a fallback value if provided,
/// otherwise resumes with `nil` for Optional result types. For other errors, resumes by throwing.
/// - Parameters:
///   - error: The error returned by HealthKit.
///   - continuation: The continuation to resume.
///   - noDataFallback: Optional closure producing a fallback value to use when the error is `errorNoData`.
func handleHKNoDataOrThrow<T>(
  error: Error,
  continuation: CheckedContinuation<T, Error>,
  noDataFallback: (() -> T)
) {
  let nsError = error as NSError
  if nsError.domain == HKError.errorDomain,
    nsError.code == HKError.Code.errorNoData.rawValue {
    continuation.resume(returning: noDataFallback())
  } else {
    continuation.resume(throwing: error)
  }
}

final class QuantityTypeModule: HybridQuantityTypeModuleSpec {
  func queryStatisticsForQuantitySeparateBySource(
    identifier: QuantityTypeIdentifier, statistics: [StatisticsOptions],
    options: StatisticsQueryOptionsWithStringUnit?
  ) -> any Promise<[QueryStatisticsResponseFromSingleSource]> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)

      if let gottenStats = try await retryingWhileStoreReopens({
        try await queryStatisticsForQuantityInternal(
          quantityType: quantityType,
          statistics: statistics,
          options: options
        )
      }) {
        let unit = try await getUnitToUse(
          unitOverride: options?.unit,
          quantityType: quantityType
        )
        return serializeStatisticsPerSource(gottenStats: gottenStats, unit: unit)
      } else {
        return []
      }
    }
  }

  func queryStatisticsCollectionForQuantitySeparateBySource(
    identifier: QuantityTypeIdentifier, statistics: [StatisticsOptions], anchorDate: Double,
    intervalComponents: IntervalComponents, options: StatisticsQueryOptionsWithStringUnit?
  ) -> any Promise<[QueryStatisticsResponseFromSingleSource]> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)

      if let statistics = try await retryingWhileStoreReopens({
        try await queryStatisticsCollectionForQuantityInternal(
          quantityType: quantityType,
          statistics: statistics,
          anchorDate: Date(epochMilliseconds: anchorDate),
          intervalComponents: intervalComponents,
          options: options
        )
      }) {

        let unit = try await getUnitToUse(
          unitOverride: options?.unit,
          quantityType: quantityType
        )

        return statistics.statistics().flatMap { statistics in
          return serializeStatisticsPerSource(gottenStats: statistics, unit: unit)
        }
      }
      return []
    }
  }

  func aggregationStyle(identifier: QuantityTypeIdentifier) throws -> AggregationStyle {
    let sampleType = try initializeQuantityType(identifier.stringValue)

    if let aggregationStyle = AggregationStyle(
      rawValue: Int32(sampleType.aggregationStyle.rawValue)) {
      return aggregationStyle
    }

    throw runtimeErrorWithPrefix(
      "Got unknown aggregation style value: \(sampleType.aggregationStyle.rawValue)")
  }

  func isQuantityCompatibleWithUnit(identifier: QuantityTypeIdentifier, unit: String) throws -> Bool {
    let sampleType = try initializeQuantityType(identifier.stringValue)

    let hkUnit = try parseUnitStringSafe(unit)

    return sampleType.is(compatibleWith: hkUnit)
  }

  func queryStatisticsForQuantity(
    identifier: QuantityTypeIdentifier,
    statistics: [StatisticsOptions],
    options: StatisticsQueryOptionsWithStringUnit?
  ) -> any Promise<QueryStatisticsResponse> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)

      if let gottenStats = try await retryingWhileStoreReopens({
        try await queryStatisticsForQuantityInternal(
          quantityType: quantityType,
          statistics: statistics,
          options: options
        )
      }) {
        let unit = try await getUnitToUse(
          unitOverride: options?.unit,
          quantityType: quantityType
        )

        return serializeStatistics(gottenStats: gottenStats, unit: unit)
      }

      return emptyStatisticsResponse(
        from: options?.filter?.date?.startDate,
        to: options?.filter?.date?.endDate
      )
    }
  }

  func queryStatisticsCollectionForQuantity(
    identifier: QuantityTypeIdentifier, statistics: [StatisticsOptions], anchorDate: Double,
    intervalComponents: IntervalComponents, options: StatisticsQueryOptionsWithStringUnit?
  ) -> any Promise<[QueryStatisticsResponse]> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)

      if let statistics = try await retryingWhileStoreReopens({
        try await queryStatisticsCollectionForQuantityInternal(
          quantityType: quantityType,
          statistics: statistics,
          anchorDate: Date(epochMilliseconds: anchorDate),
          intervalComponents: intervalComponents,
          options: options
        )
      }) {
        let unit = try await getUnitToUse(
          unitOverride: options?.unit,
          quantityType: quantityType
        )

        return statistics.statistics().map { statistics in
          return serializeStatistics(gottenStats: statistics, unit: unit)
        }
      }

      return []
    }
  }

  func queryQuantitySamplesWithAnchor(
    identifier: QuantityTypeIdentifier, options: QueryOptionsWithAnchorAndStringUnit
  ) -> any Promise<QuantitySamplesWithAnchorResponse> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)
      let predicate = createPredicateForSamples(options.filter)

      let unit = try await getUnitToUse(
        unitOverride: options.unit,
        quantityType: quantityType
      )

      let response = try await sampleAnchoredQueryAsync(
        sampleType: quantityType,
        limit: options.limit,
        queryAnchor: options.anchor,
        predicate: predicate
      )

      let quantitySamples = response.samples.compactMap { sample in
        if let quantitySample = sample as? HKQuantitySample {
          do {
            return try serializeQuantitySample(
              sample: quantitySample,
              unit: unit
            )
          } catch {
            warnWithPrefix("queryQuantitySamplesWithAnchor: \(error.localizedDescription)")
          }
        }
        return nil
      }

      return QuantitySamplesWithAnchorResponse(
        samples: quantitySamples,
        deletedSamples: response.deletedSamples,
        newAnchor: response.newAnchor
      )
    }
  }

  func saveQuantitySample(
    identifier: QuantityTypeIdentifierWriteable,
    unit: String,
    value: Double,
    start: Double,
    end: Double,
    metadata: AnyJSON
  ) -> any Promise<QuantitySample?> {
    return .async {
      let unit = try parseUnitStringSafe(unit)
      let quantity = HKQuantity.init(unit: unit, doubleValue: value)
      let typeIdentifier = HKQuantityType(
        HKQuantityTypeIdentifier(rawValue: identifier.stringValue)
      )
      let metadata = try deserializeMetadata(metadata)

      let sample = HKQuantitySample.init(
        type: typeIdentifier,
        quantity: quantity,
        start: Date(epochMilliseconds: start),
        end: Date(epochMilliseconds: end),
        metadata: metadata
      )

      let succeeded = try await saveAsync(sample: sample)

      return succeeded ? try serializeQuantitySample(sample: sample, unit: unit) : nil
    }
  }

  func queryQuantitySamples(
    identifier: QuantityTypeIdentifier, options: QueryOptionsWithSortOrderAndStringUnit
  ) -> any Promise<[QuantitySample]> {
    return .async {
      let quantityType = try initializeQuantityType(identifier.stringValue)
      let unit = try await getUnitToUse(unitOverride: options.unit, quantityType: quantityType)
      let samples = try await sampleQueryAsync(
        sampleType: quantityType,
        limit: options.limit,
        predicate: createPredicateForSamples(options.filter),
        sortDescriptors: getSortDescriptors(ascending: options.ascending)
      )

      return samples.compactMap({ sample in
        if let sample = sample as? HKQuantitySample {
          do {
            let serialized = try serializeQuantitySample(
              sample: sample,
              unit: unit
            )

            return serialized
          } catch {
            warnWithPrefix("Error serializing quantity sample: \(error.localizedDescription)")
          }
        }
        return nil
      })
    }
  }

}
