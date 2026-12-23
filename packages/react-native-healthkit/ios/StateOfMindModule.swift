import HealthKit
import NitroModules
import ReactNativeHealthkitCore

@available(iOS 18.0, *)
func serializeStateOfMindSample(sample: HKStateOfMind) -> StateOfMindSample {
  // todo: warn if we get unknown labels??
  let associations = sample.associations.compactMap { association in
    if let association = StateOfMindAssociation(rawValue: Int32(association.rawValue)) {
      return association
    }

    warnWithPrefix(
      "serializeStateOfMindSample: Unrecognized StateOfMindAssociation rawValue: \(association.rawValue)"
    )

    return nil
  }

  // todo: warn if we get unknown labels??
  let labels = sample.labels.compactMap { label in
    if let label = StateOfMindLabel(rawValue: Int32(label.rawValue)) {
      return label
    }

    warnWithPrefix(
      "serializeStateOfMindSample Unrecognized StateOfMindLabel rawValue: \(label.rawValue)")
    return nil
  }

  return StateOfMindSample(
    startDate: sample.startDate.epochMilliseconds,
    endDate: sample.endDate.epochMilliseconds,
    metadata: serializeMetadata(sample.metadata),
    sampleType: serializeSampleType(sample.sampleType),
    hasUndeterminedDuration: sample.hasUndeterminedDuration,
    uuid: sample.uuid.uuidString,
    sourceRevision: serializeSourceRevision(sample.sourceRevision),
    device: serializeDevice(hkDevice: sample.device),
    valence: sample.valence,
    kind: StateOfMindKind(rawValue: Int32(sample.kind.rawValue))!,
    valenceClassification: StateOfMindValenceClassification(
      rawValue: Int32(sample.valenceClassification.rawValue))!,
    associations: associations,
    labels: labels
  )
}

final class StateOfMindModule: HybridStateOfMindModuleSpec {
  func queryStateOfMindSamplesWithAnchor(options: QueryOptionsWithAnchor) -> any Promise<
    StateOfMindSamplesWithAnchorResponse
  > {
    return .async {
      if #available(iOS 18.0, *) {
        let predicate = createPredicateForSamples(options.filter)

        let response = try await sampleAnchoredQueryAsync(
          sampleType: .stateOfMindType(),
          limit: options.limit,
          queryAnchor: options.anchor,
          predicate: predicate
        )

        let samples = response.samples.compactMap { sample in
          if let sample = sample as? HKStateOfMind {
            return serializeStateOfMindSample(sample: sample)
          }
          return nil
        }

        return StateOfMindSamplesWithAnchorResponse(
          samples: samples,
          deletedSamples: response.deletedSamples,
          newAnchor: response.newAnchor
        )
      } else {
        throw runtimeErrorWithPrefix(
          "StateOfMind is only available on iOS 18 and later")
      }
    }
  }

  func queryStateOfMindSamples(
    options: QueryOptionsWithSortOrder
  ) -> any Promise<[StateOfMindSample]> {
    return .async {
      if #available(iOS 18.0, *) {
        let predicate = createPredicateForSamples(options.filter)

        return try await sampleQueryAsync(
          sampleType: .stateOfMindType(),
          limit: options.limit,
          predicate: predicate,
          sortDescriptors: getSortDescriptors(ascending: options.ascending)
        ).compactMap { sample in
          if let sample = sample as? HKStateOfMind {
            return serializeStateOfMindSample(sample: sample)
          }
          return nil
        }
      } else {
        throw runtimeErrorWithPrefix(
          "StateOfMind is only available on iOS 18 and later")
      }
    }
  }

  func saveStateOfMindSample(
    date: Double,
    kind: StateOfMindKind,
    valence: Double,
    labels: [StateOfMindLabel],
    associations: [StateOfMindAssociation],
    metadata: AnyJSON
  ) -> any Promise<StateOfMindSample?> {

    return .async {
      if #available(iOS 18, *) {
        // Convert enum values to HKStateOfMind types
        if let hkKind = HKStateOfMind.Kind.init(rawValue: Int(kind.rawValue)) {
          let hkLabels = labels.compactMap {
            if let label = HKStateOfMind.Label.init(rawValue: Int($0.rawValue)) {
              return label
            }
            warnWithPrefix(
              "saveStateOfMindSample: Unknown StateOfMindLabel rawValue: \($0.rawValue), skipping"
            )
            return nil
          }
          let hkAssociations = associations.compactMap {
            if let association = HKStateOfMind.Association.init(rawValue: Int($0.rawValue)) {
              return association
            }
            warnWithPrefix(
              "saveStateOfMindSample: Unknown StateOfMindAssociation rawValue: \($0.rawValue), skipping"
            )
            return nil
          }

          let sample = HKStateOfMind(
            date: Date(epochMilliseconds: date),
            kind: hkKind,
            valence: valence,
            labels: hkLabels,
            associations: hkAssociations,
            metadata: try deserializeMetadata(metadata) ?? [:]
          )

          let succeeded = try await saveAsync(sample: sample)

          return succeeded ? serializeStateOfMindSample(sample: sample) : nil
        }
        throw runtimeErrorWithPrefix(
          "saveStateOfMindSample: Unknown StateOfMindKind rawValue: \(kind.rawValue)")
      }
      throw runtimeErrorWithPrefix("saveStateOfMindSample is only available on iOS 18 and later")
    }

  }
}
