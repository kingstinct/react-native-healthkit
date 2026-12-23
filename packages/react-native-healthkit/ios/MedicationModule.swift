//
//  MedicationModule.swift
//  Pods
//
//  Created by Robert Herber on 2025-12-10.
//

import HealthKit
import NitroModules
import ReactNativeHealthkitCore

#if compiler(>=6.2)
  @available(iOS 26.0, *)
  func deserializeHKMedicationConceptIdentifier(base64String: String?) throws
    -> HKHealthConceptIdentifier? {
    return try fromBase64(base64String: base64String, as: HKHealthConceptIdentifier.self)
  }

  @available(iOS 26.0, *)
  func getLogStatus(_ logStatus: HKMedicationDoseEvent.LogStatus) throws
    -> MedicationDoseEventLogStatus {
    if let rawValue = Int32(exactly: logStatus.rawValue) {
      if let logStatus = MedicationDoseEventLogStatus.init(rawValue: rawValue) {
        return logStatus
      }
      throw runtimeErrorWithPrefix(
        "Unable to convert HKMedicationDoseEvent.LogStatus with \(rawValue) to MedicationDoseEventLogStatus"
      )
    }
    throw runtimeErrorWithPrefix(
      "Unable to convert HKMedicationDoseEvent.LogStatus to MedicationDoseEventLogStatus")
  }

  @available(iOS 26.0, *)
  func getScheduleType(_ scheduleType: HKMedicationDoseEvent.ScheduleType) throws
    -> MedicationDoseEventScheduleType {
    if let rawValue = Int32(exactly: scheduleType.rawValue) {
      if let scheduleType = MedicationDoseEventScheduleType.init(rawValue: rawValue) {
        return scheduleType
      }
      throw runtimeErrorWithPrefix(
        "Unable to convert HKMedicationDoseEvent.ScheduleType with \(rawValue) to MedicationDoseEventScheduleType"
      )
    }
    throw runtimeErrorWithPrefix(
      "Unable to convert HKMedicationDoseEvent.ScheduleType to MedicationDoseEventScheduleType")
  }

  @available(iOS 26.0, *)
  func buildMedicationNameLookup(datePredicate: NSPredicate?) async -> [String: (name: String, nickname: String?)] {
    var lookup: [String: (name: String, nickname: String?)] = [:]
    do {
      let q = HKUserAnnotatedMedicationQueryDescriptor()
      let medications = try await q.result(for: healthStore)
      for med in medications {
        let medPredicate = HKQuery.predicateForMedicationDoseEvent(
          medicationConceptIdentifier: med.medication.identifier)
        let combinedPredicate: NSPredicate?
        if let dp = datePredicate {
          combinedPredicate = NSCompoundPredicate(
            andPredicateWithSubpredicates: [dp, medPredicate])
        } else {
          combinedPredicate = medPredicate
        }
        let events = try await sampleQueryAsync(
          sampleType: HKSeriesType.medicationDoseEventType(),
          limit: 0,
          predicate: combinedPredicate,
          sortDescriptors: nil)
        for event in events {
          lookup[event.uuid.uuidString] = (name: med.medication.displayText, nickname: med.nickname)
        }
      }
    } catch {
      warnWithPrefix("Failed to build medication name lookup: \(error.localizedDescription)")
    }
    return lookup
  }

  @available(iOS 26.0, *)
  func serializeMedicationEvent(
    sample: HKMedicationDoseEvent,
    medicationNameLookup: [String: (name: String, nickname: String?)] = [:]
  ) throws -> MedicationDoseEvent {
    let info = medicationNameLookup[sample.uuid.uuidString]
    let displayText = info?.name
    var metadata = serializeMetadataValues(sample.metadata)
    if let nickname = info?.nickname {
      metadata["HKMedicationNickname"] = .string(nickname)
    }

    return MedicationDoseEvent(
      scheduledDate: sample.scheduledDate?.epochMilliseconds,
      startDate: sample.startDate.epochMilliseconds,
      endDate: sample.endDate.epochMilliseconds,
      metadata: AnyJSON(data: metadataToJSON(metadata)),
      sampleType: serializeSampleType(sample.sampleType),
      hasUndeterminedDuration: sample.hasUndeterminedDuration,
      uuid: sample.uuid.uuidString,
      sourceRevision: serializeSourceRevision(sample.sourceRevision),
      device: serializeDevice(hkDevice: sample.device),
      scheduleType: try getScheduleType(sample.scheduleType),
      medicationConceptIdentifier: try serializeMedicationConceptIdentifier(
        sample.medicationConceptIdentifier),
      medicationDisplayText: displayText,
      scheduledDoseQuantity: sample.scheduledDoseQuantity,
      doseQuantity: sample.doseQuantity,
      logStatus: try getLogStatus(sample.logStatus),
      unit: sample.unit.unitString
    )
  }

  @available(iOS 26.0, *)
  func serializeMedicationConceptIdentifier(_ identifier: HKHealthConceptIdentifier) throws
    -> String {
    if let base64String = toBase64(identifier) {
      return base64String
    }
    throw runtimeErrorWithPrefix("Unable to serialize HKHealthConceptIdentifier")
  }

  @available(iOS 26.0, *)
  func getGeneralForm(hkGeneralForm: HKMedicationGeneralForm) throws -> GeneralForm {
    if let generalForm = GeneralForm.init(fromString: hkGeneralForm.rawValue) {
      return generalForm
    }
    throw runtimeErrorWithPrefix(
      "Unable to convert HKMedicationGeneralForm with \(hkGeneralForm.rawValue) to GeneralForm, no matching value found"
    )
  }

  @available(iOS 26.0, *)
  func serializeMedication(medication: HKUserAnnotatedMedication) throws -> UserAnnotatedMedication {
    return UserAnnotatedMedication(
      isArchived: medication.isArchived,
      hasSchedule: medication.hasSchedule,
      nickname: medication.nickname,
      medication: MedicationConcept(
        identifier: try serializeMedicationConceptIdentifier(medication.medication.identifier),
        displayText: medication.medication.displayText,
        generalForm: try getGeneralForm(hkGeneralForm: medication.medication.generalForm),
        relatedCodings: medication.medication.relatedCodings.map({ c in
          return RelatedCoding(system: c.system, code: c.code, version: c.version)
        })
      ),
    )
  }

  final class MedicationModule: HybridMedicationModuleSpec {
    func queryMedications() -> any Promise<[UserAnnotatedMedication]> {
      return .async {
        if #available(iOS 26.0, *) {
          let q = HKUserAnnotatedMedicationQueryDescriptor()

          let medications = try await q.result(for: healthStore)

          return try medications.compactMap({ medication in
            return try serializeMedication(medication: medication)
          })
        }
        warnWithPrefix(
          "queryMedications is only available on iOS 26 and above")
        return []
      }
    }

    func queryMedicationEvents(options: QueryOptionsWithSortOrder) -> any Promise<[MedicationDoseEvent]> {
      return .async {
        if #available(iOS 26.0, *) {
          let predicate = createPredicateForSamples(options.filter)

          let doseEvents = try await sampleQueryAsync(
            sampleType: HKSeriesType.medicationDoseEventType(),
            limit: options.limit,
            predicate: predicate,
            sortDescriptors: getSortDescriptors(ascending: options.ascending)
          )

          let nameLookup = await buildMedicationNameLookup(datePredicate: predicate)

          return try doseEvents.compactMap({ sample in
            if let event = sample as? HKMedicationDoseEvent {
              return try serializeMedicationEvent(sample: event, medicationNameLookup: nameLookup)
            }
            return nil
          })
        }
        warnWithPrefix("queryMedicationEvents is only available on iOS 26 and above")
        return []
      }
    }

    func requestMedicationsAuthorization() -> any Promise<Bool> {
      return .async {
        if #available(iOS 26.0, *) {
          try await healthStore.requestPerObjectReadAuthorization(
            for: .userAnnotatedMedicationType(), predicate: nil)
          return true
        } else {
          warnWithPrefix(
            "requestMedicationsAuthorization is only available on iOS 26 and above"
          )
          return false
        }
      }
    }

    func queryMedicationEventsWithAnchor(options: QueryOptionsWithAnchor) -> any Promise<
      MedicationDoseEventsWithAnchorResponse
    > {
      return .async {
        if #available(iOS 26.0, *) {
          let predicate = createPredicateForSamples(options.filter)

          let response = try await sampleAnchoredQueryAsync(
            sampleType: HKSeriesType.medicationDoseEventType(),
            limit: options.limit,
            queryAnchor: options.anchor,
            predicate: predicate
          )

          let nameLookup = await buildMedicationNameLookup(datePredicate: predicate)

          let serializedSamples = try response.samples.compactMap { s in
            if let sample = s as? HKMedicationDoseEvent {
              return try serializeMedicationEvent(sample: sample, medicationNameLookup: nameLookup)
            }
            return nil
          }

          return MedicationDoseEventsWithAnchorResponse(
            samples: serializedSamples,
            deletedSamples: response.deletedSamples,
            newAnchor: response.newAnchor
          )
        }
        throw runtimeErrorWithPrefix("queryMedicationEventsWithAnchor requires iOS 26.0 or later")
      }
    }
  }

#else
  final class MedicationModule: HybridMedicationModuleSpec {
    func queryMedications() -> any Promise<[UserAnnotatedMedication]> {
      return .async {
        throw runtimeErrorWithPrefix("queryMedications needs to be built with XCode 26.0 or later")
      }
    }

    func queryMedicationEvents(options: QueryOptionsWithSortOrder) -> any Promise<[MedicationDoseEvent]> {
      return .async {
        throw runtimeErrorWithPrefix(
          "queryMedicationEvents needs to be built with XCode 26.0 or later")
      }
    }

    func requestMedicationsAuthorization() -> any Promise<Bool> {
      return .async {
        throw runtimeErrorWithPrefix(
          "requestMedicationsAuthorization needs to be built with XCode 26.0 or later")
      }
    }

    func queryMedicationEventsWithAnchor(options: QueryOptionsWithAnchor)
      -> any Promise<MedicationDoseEventsWithAnchorResponse> {
      return .async {
        throw runtimeErrorWithPrefix(
          "queryMedicationEventsWithAnchor needs to be built with XCode 26.0 or later")
      }
    }

  }

#endif
