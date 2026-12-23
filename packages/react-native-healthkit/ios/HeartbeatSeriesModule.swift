import HealthKit
import NitroModules
import ReactNativeHealthkitCore

func serializeHeartbeatSeriesSample(sample: HKHeartbeatSeriesSample) async throws
  -> HeartbeatSeriesSample {
  let heartbeats = try await getHeartbeatSeriesHeartbeats(sample: sample)

  return HeartbeatSeriesSample(
    startDate: sample.startDate.epochMilliseconds,
    endDate: sample.endDate.epochMilliseconds,
    metadata: serializeMetadata(sample.metadata),
    sampleType: serializeSampleType(sample.sampleType),
    hasUndeterminedDuration: sample.hasUndeterminedDuration,
    uuid: sample.uuid.uuidString,
    sourceRevision: serializeSourceRevision(sample.sourceRevision),
    device: serializeDevice(hkDevice: sample.device),
    heartbeats: heartbeats
  )
}

func getHeartbeatSeriesHeartbeats(sample: HKHeartbeatSeriesSample) async throws -> [Heartbeat] {
  return try await withCheckedThrowingContinuation { continuation in
    var allBeats: [Heartbeat] = []

    let query = HKHeartbeatSeriesQuery(heartbeatSeries: sample) {
      (
        _: HKHeartbeatSeriesQuery, timeSinceSeriesStart: TimeInterval, precededByGap: Bool,
        done: Bool, error: Error?
      ) in

      DispatchQueue.main.async {
        if let error = error {
          continuation.resume(throwing: error)
          return
        }

        let heartbeat = Heartbeat(
          timeSinceSeriesStart: timeSinceSeriesStart,
          precededByGap: precededByGap
        )

        allBeats.append(heartbeat)

        if done {
          continuation.resume(returning: allBeats)
        }
      }
    }

    healthStore.execute(query)
  }
}

final class HeartbeatSeriesModule: HybridHeartbeatSeriesModuleSpec {
  func queryHeartbeatSeriesSamples(
    options: QueryOptionsWithSortOrder
  ) -> any Promise<[HeartbeatSeriesSample]> {

    return .async {
      let predicate = createPredicateForSamples(options.filter)

      let samples = try await sampleQueryAsync(
        sampleType: HKSeriesType.heartbeat(),
        limit: options.limit,
        predicate: predicate,
        sortDescriptors: getSortDescriptors(ascending: options.ascending)
      )
      var serializedSamples: [HeartbeatSeriesSample] = []

      for sample in samples {
        guard let heartbeatSample = sample as? HKHeartbeatSeriesSample else { continue }

        let serialized = try await serializeHeartbeatSeriesSample(sample: heartbeatSample)
        serializedSamples.append(serialized)
      }

      return serializedSamples
    }
  }

  func queryHeartbeatSeriesSamplesWithAnchor(
    options: QueryOptionsWithAnchor
  ) -> any Promise<HeartbeatSeriesSamplesWithAnchorResponse> {
    return .async {
      let predicate = createPredicateForSamples(options.filter)

      let response = try await sampleAnchoredQueryAsync(
        sampleType: HKSeriesType.heartbeat(),
        limit: options.limit,
        queryAnchor: options.anchor,
        predicate: predicate
      )

      var serializedSamples: [HeartbeatSeriesSample] = []

      for sample in response.samples {
        guard let heartbeatSample = sample as? HKHeartbeatSeriesSample else { continue }
        let serialized = try await serializeHeartbeatSeriesSample(sample: heartbeatSample)
        serializedSamples.append(serialized)
      }

      return HeartbeatSeriesSamplesWithAnchorResponse(
        samples: serializedSamples,
        deletedSamples: response.deletedSamples,
        newAnchor: response.newAnchor
      )
    }
  }

}
