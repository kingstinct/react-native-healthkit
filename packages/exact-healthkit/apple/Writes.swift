// The sends, against HealthKit: authorization, saves and deletes. `Writes`
// builds and checks the objects a save names, which needs no store, so the
// agent's store checks a save as HealthKit's path does.
import CoreLocation
import Foundation
import HealthKit

enum Writes {
    /// Whether an app may ask to share `id`: HealthKit raises for a type no
    /// app writes, an exception Swift cannot catch, so it is refused first.
    static func isShareable(_ id: String) -> Bool {
        guard Identifiers.sampleType(id) != nil, !Tables.readOnly.contains(id) else { return false }
        return ![Identifiers.electrocardiogram, Identifiers.medicationDoseEvent].contains(id)
    }

    /// The types an authorization request names, refused where HealthKit would raise.
    static func authorization(_ args: [String: Any]) throws -> (share: [String], read: [String]) {
        let share = Convert.strings(args, "toShare"), read = Convert.strings(args, "toRead")
        if let readOnly = share.first(where: { !isShareable($0) }) {
            throw Failure.type("\(readOnly) cannot be shared: HealthKit lets no app write it")
        }
        // A type read only object by object.
        if let perObject = read.first(where: { [Identifiers.visionPrescription, Identifiers.userAnnotatedMedication].contains($0) }) {
            throw Failure.type("\(perObject) is asked for with requestPerObjectReadAuthorization")
        }
        return (share, read)
    }

    static func dates(_ args: [String: Any]) throws -> (Date, Date) {
        let start = Convert.date(try Convert.number(args, "startDate")), end = Convert.date(try Convert.number(args, "endDate"))
        guard start <= end else { throw Failure.type("`endDate` is before `startDate`") }
        return (start, end)
    }

    private static func shareable(_ id: String) throws {
        guard isShareable(id) else { throw Failure.type("\(id) cannot be written: HealthKit lets no app write it") }
    }

    static func metadata(_ args: [String: Any]) throws -> [String: Any]? {
        try Convert.metadata(entries: args["metadata"] as? [[String: Any]])
    }

    /// The quantity sample `r` names, and the unit it names it in.
    static func quantitySample(_ r: [String: Any], metadata outer: [String: Any]? = nil) throws -> (HKQuantitySample, HKUnit) {
        let id = try Convert.string(r, r["quantityType"] != nil ? "quantityType" : "identifier")
        try shareable(id)
        guard let type = Identifiers.quantityType(id) else { throw Failure("NotSupportedError", "no quantity type \(id) on this OS") }
        guard let unit = try Convert.unit(r, for: type) else { throw Failure.type("`unit` is a string") }
        let value = try Convert.number(r, r["quantity"] != nil ? "quantity" : "value")
        let (start, end) = try dates(r)
        let sample = HKQuantitySample(type: type, quantity: HKQuantity(unit: unit, doubleValue: value), start: start, end: end,
                                      metadata: try metadata(r) ?? outer)
        return (sample, unit)
    }

    static func categorySample(_ r: [String: Any]) throws -> HKCategorySample {
        let id = try Convert.string(r, r["categoryType"] != nil ? "categoryType" : "identifier")
        try shareable(id)
        guard let type = Identifiers.categoryType(id) else { throw Failure("NotSupportedError", "no category type \(id) on this OS") }
        let (start, end) = try dates(r)
        return HKCategorySample(type: type, value: try Convert.int(r, "value"), start: start, end: end, metadata: try metadata(r))
    }

    static func correlation(_ args: [String: Any]) throws -> HKCorrelation {
        let id = try Convert.string(args, "identifier")
        guard let type = Identifiers.correlationType(id) else { throw Failure("NotSupportedError", "no correlation type \(id) on this OS") }
        let quantities = try Convert.records(args, "quantitySamples").map { try quantitySample($0).0 }
        let categories = try Convert.records(args, "categorySamples").map(categorySample)
        let objects = Set<HKSample>(quantities as [HKSample] + categories as [HKSample])
        guard !objects.isEmpty else { throw Failure.type("a correlation holds at least one sample") }
        let (start, end) = try dates(args)
        return HKCorrelation(type: type, start: start, end: end, objects: objects, metadata: try metadata(args))
    }

    static func activityType(_ args: [String: Any], _ key: String = "workoutActivityType") throws -> HKWorkoutActivityType {
        guard let type = try Predicates.activityType(args, key) else { throw Failure.type("`\(key)` is a number") }
        return type
    }

    @available(iOS 18.0, *)
    static func stateOfMind(_ args: [String: Any]) throws -> HKStateOfMind {
        guard let kind = HKStateOfMind.Kind(rawValue: try Convert.int(args, "kind")) else {
            throw Failure.type("`kind` is an HKStateOfMind.Kind")
        }
        let labels = (args["labels"] as? [Any] ?? []).compactMap { ($0 as? NSNumber).flatMap { HKStateOfMind.Label(rawValue: $0.intValue) } }
        let associations = (args["associations"] as? [Any] ?? []).compactMap {
            ($0 as? NSNumber).flatMap { HKStateOfMind.Association(rawValue: $0.intValue) }
        }
        return HKStateOfMind(date: Convert.date(try Convert.number(args, "date")), kind: kind, valence: try Convert.number(args, "valence"),
                             labels: labels, associations: associations, metadata: try metadata(args))
    }
}

extension Live {
    // MARK: authorization

    func requestAuthorization(_ args: [String: Any]) async throws -> Bool {
        let (share, read) = try shareAndRead(args)
        guard !share.isEmpty || !read.isEmpty else { throw Failure.type("name a type in `toShare` or `toRead`") }
        try await store.requestAuthorization(toShare: share, read: read)
        return true
    }

    func requestPerObject(_ args: [String: Any]) async throws -> Any {
        let id = try Convert.string(args, "identifier")
        guard [Identifiers.visionPrescription, Identifiers.userAnnotatedMedication].contains(id),
              let type = Identifiers.objectType(id)
        else { throw Failure.type("\(id) takes no per-object authorization") }
        try await store.requestPerObjectReadAuthorization(for: type, predicate: nil)
        return NSNull()
    }

    func requestMedications() async throws -> Bool {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            try await store.requestPerObjectReadAuthorization(for: HKObjectType.userAnnotatedMedicationType(), predicate: nil)
            return true
        }
        #endif
        throw Failure("NotSupportedError", "Medications need iOS 26")
    }

    // MARK: saving

    /// The stored copy of `sample`: the object an app makes has no source
    /// revision until HealthKit stores it, so a save answers what it reads back.
    func stored<T: HKSample>(_ sample: T) async throws -> T {
        let found = try await HKSampleQueryDescriptor(predicates: [.sample(type: sample.sampleType, predicate: HKQuery.predicateForObject(with: sample.uuid))],
                                                      sortDescriptors: [], limit: 1).result(for: store)
        return found.first as? T ?? sample
    }

    /// `sample` saved, and as HealthKit stored it.
    func saved<T: HKSample>(_ sample: T) async throws -> T {
        try await store.save(sample)
        return try await stored(sample)
    }

    func saveQuantity(_ args: [String: Any]) async throws -> Any {
        let (sample, unit) = try Writes.quantitySample(args)
        return Convert.quantitySample(try await saved(sample), unit)
    }

    func saveCategory(_ args: [String: Any]) async throws -> Any {
        Convert.categorySample(try await saved(try Writes.categorySample(args)))
    }

    func saveCorrelation(_ args: [String: Any]) async throws -> Any {
        try await correlations([try await saved(try Writes.correlation(args))]).first ?? NSNull()
    }

    func saveWorkout(_ args: [String: Any]) async throws -> Any {
        let activity = try Writes.activityType(args)
        let (start, end) = try Writes.dates(args)
        let metadata = try Writes.metadata(args)
        let samples = try Convert.records(args, "quantities").map { try Writes.quantitySample($0, metadata: metadata).0 }
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = activity
        let builder = HKWorkoutBuilder(healthStore: store, configuration: configuration, device: .local())
        try await builder.beginCollection(at: start)
        if !samples.isEmpty { try await builder.addSamples(samples) }
        // Totals with no samples of their own become one sample each over the workout.
        let totals = Convert.record(args, "totals") ?? [:]
        var extra: [HKSample] = []
        if let meters = Convert.optionalNumber(totals, "distance"), meters != 0,
           !samples.contains(where: { $0.quantity.is(compatibleWith: .meter()) }) {
            let type = HKQuantityType(Convert.distanceType(activity))
            extra.append(HKQuantitySample(type: type, quantity: HKQuantity(unit: .meter(), doubleValue: meters), start: start, end: end))
        }
        if let kcal = Convert.optionalNumber(totals, "energyBurned"), kcal != 0,
           !samples.contains(where: { $0.quantity.is(compatibleWith: .kilocalorie()) }) {
            extra.append(HKQuantitySample(type: HKQuantityType(.activeEnergyBurned), quantity: HKQuantity(unit: .kilocalorie(), doubleValue: kcal),
                                          start: start, end: end))
        }
        if !extra.isEmpty { try await builder.addSamples(extra) }
        if let metadata { try await builder.addMetadata(metadata) }
        try await builder.endCollection(at: end)
        guard let workout = try await builder.finishWorkout() else { throw Failure("NotReadableError", "HealthKit saved no workout") }
        return Convert.workout(workout)
    }

    func saveRoute(_ args: [String: Any]) async throws -> Bool {
        let w = try await workout(args)
        let locations = try Convert.records(args, "locations").map(Convert.clLocation)
        let builder = HKWorkoutRouteBuilder(healthStore: store, device: nil)
        try await builder.insertRouteData(locations)
        _ = try await builder.finishRoute(with: w, metadata: nil)
        return true
    }

    func saveStateOfMind(_ args: [String: Any]) async throws -> Any {
        guard #available(iOS 18.0, *) else { throw Failure("NotSupportedError", "State of mind needs iOS 18") }
        return Convert.stateOfMind(try await saved(try Writes.stateOfMind(args)))
    }

    func startWatchApp(_ args: [String: Any]) async throws -> Bool {
        guard let c = Convert.record(args, "workoutConfiguration") else { throw Failure.type("`workoutConfiguration` is a record") }
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = try Writes.activityType(c, "activityType")
        if let l = Convert.optionalNumber(c, "locationType"),
           let location = HKWorkoutSessionLocationType(rawValue: try Convert.int(l, "locationType")) {
            configuration.locationType = location
        }
        try await store.startWatchApp(toHandle: configuration)
        return true
    }

    // MARK: deleting

    func deleteObjects(_ args: [String: Any]) async throws -> Double {
        let id = try Convert.string(args, "identifier")
        guard let type = Identifiers.sampleType(id) else { throw Failure("NotSupportedError", "no sample type \(id) on this OS") }
        guard let predicate = try await Predicates.of(args, type: type, store: store) else {
            throw Failure.type("a delete names a `filter`")
        }
        return Double(try await store.deleteObjects(of: type, predicate: predicate))
    }
}
