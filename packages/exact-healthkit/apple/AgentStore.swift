// The agent's Health store: what the package answers under Exact's agent,
// where it makes no `HKHealthStore`. It starts from `fixture/health.json`
// (or the fixture file the agent's `store` word names) and keeps what the
// app saves and deletes, so a drive reads its own writes back. It holds
// quantity, category, correlation, workout and state of mind samples and
// the characteristics; every other read answers empty. Saves are checked
// and built as HealthKit's path builds them (`Writes`), filters combine as
// its predicates do (`Predicates.combine`), and units convert with
// HealthKit's own `HKQuantity`, none of which needs a store.
//
// A type the runner says the person did not share (`shared=false`) reads
// as HealthKit reads it: only the samples this app wrote. The agent's `now`
// hides samples starting after it; calendar intervals are in the session's
// zone (`EXACT_AGENT_TIME_ZONE`, UTC unless the drive names one).
import Foundation
import HealthKit

final class AgentStore: Backend {
    private static let fixtures = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .appendingPathComponent("fixture")
    static let appBundle = Bundle.main.bundleIdentifier ?? "app"
    private static let utc = TimeZone(identifier: "UTC")!
    let zone = ProcessInfo.processInfo.environment["EXACT_AGENT_TIME_ZONE"].flatMap(TimeZone.init(identifier:)) ?? AgentStore.utc

    /// A sample: its record as the interface answers it, when it was
    /// written, and the workout it was saved with.
    private struct Entry {
        var record: [String: Any]
        var revision: Int
        var workout: UUID?
    }

    private typealias Match = (Entry) -> Bool

    private var entries: [Entry] = []
    private var deleted: [(uuid: String, id: String, revision: Int)] = []
    private var revision = 0
    private var characteristics: [String: Any] = [:]
    private let lock = NSLock()
    /// Permission states the runner told, by name, its facts, and the agent's `now`.
    private var told: [String: String] = [:]
    private var facts: [String: [String: Any]] = [:]
    private var now: Double?

    init() { _ = load("health.json") }

    func tell(_ states: [String: String]) { lock.withLock { told = states } }

    func prefer(facts: [String: [String: Any]], now: String?) {
        let at = now.flatMap { Self.time($0, zone) }
        lock.withLock {
            self.facts = facts
            self.now = at
        }
    }

    /// Loads a fixture: inline JSON (`{…}`), or a file of the package's
    /// `fixture/`; `health.json` falls back to the copy compiled in, since a
    /// simulator app may not read the package's files. False where there is none.
    func load(_ name: String) -> Bool {
        let text = name.trimmingCharacters(in: .whitespaces)
        var data: Data?
        if text.hasPrefix("{") {
            data = Data(text.utf8)
        } else if !text.contains("/") {
            data = (try? Data(contentsOf: Self.fixtures.appendingPathComponent(text)))
                ?? (text == "health.json" ? Data(Tables.defaultFixture.utf8) : nil)
        }
        guard let data, let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return false }
        lock.lock()
        defer { lock.unlock() }
        entries = []
        deleted = []
        revision = 0
        characteristics = json["characteristics"] as? [String: Any] ?? [:]
        let source = ["name": "Health", "bundleIdentifier": "com.apple.Health"]
        for q in json["quantities"] as? [[String: Any]] ?? [] {
            guard let id = q["identifier"] as? String, let unit = q["unit"] as? String,
                  let value = (q["quantity"] as? NSNumber)?.doubleValue,
                  let start = Self.time(q["startDate"]) else { continue }
            let end = Self.time(q["endDate"]) ?? start
            var r = Self.base(id, start, end, q["uuid"] as? String, source: q["source"] as? [String: Any] ?? source)
            r["quantityType"] = id
            r["quantity"] = value
            r["unit"] = unit
            add(r)
        }
        for c in json["categories"] as? [[String: Any]] ?? [] {
            guard let id = c["identifier"] as? String, let value = (c["value"] as? NSNumber)?.doubleValue,
                  let start = Self.time(c["startDate"]) else { continue }
            var r = Self.base(id, start, Self.time(c["endDate"]) ?? start, c["uuid"] as? String, source: c["source"] as? [String: Any] ?? source)
            r["categoryType"] = id
            r["value"] = value
            add(r)
        }
        for w in json["workouts"] as? [[String: Any]] ?? [] {
            guard let type = (w["workoutActivityType"] as? NSNumber)?.doubleValue, let start = Self.time(w["startDate"]),
                  let end = Self.time(w["endDate"]) else { continue }
            var r = Self.base(Identifiers.workout, start, end, w["uuid"] as? String, source: w["source"] as? [String: Any] ?? source)
            Self.fillWorkout(&r, type, start, end, energy: (w["totalEnergyBurned"] as? NSNumber)?.doubleValue,
                             distance: (w["totalDistance"] as? NSNumber)?.doubleValue)
            add(r)
        }
        return true
    }

    private static let isoFormats: [ISO8601DateFormatter] = [
        [.withInternetDateTime, .withFractionalSeconds], [.withInternetDateTime], [.withFullDate],
    ].map { (options: ISO8601DateFormatter.Options) in
        let f = ISO8601DateFormatter()
        f.formatOptions = options
        return f
    }

    /// A date written as ms or as ISO 8601; one with no zone (`2026-10-14T09:00`) in `zone`.
    static func time(_ value: Any?, _ zone: TimeZone = utc) -> Double? {
        if let n = value as? NSNumber { return n.doubleValue }
        guard let s = value as? String else { return nil }
        if let d = isoFormats.lazy.compactMap({ $0.date(from: s) }).first { return Convert.ms(d) }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = zone
        for format in ["yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd'T'HH:mm"] {
            f.dateFormat = format
            if let d = f.date(from: s) { return Convert.ms(d) }
        }
        return nil
    }

    private static func revision(_ source: [String: Any]) -> [String: Any] {
        ["source": source, "version": NSNull(), "operatingSystemVersion": "26.0.0", "productType": NSNull()]
    }

    private static func base(_ id: String, _ start: Double, _ end: Double, _ uuid: String?, source: [String: Any]) -> [String: Any] {
        [
            "uuid": uuid ?? UUID().uuidString, "sourceRevision": revision(source), "device": NSNull(), "metadata": [[String: Any]](),
            "sampleType": ["identifier": id, "allowsRecalibrationForEstimates": false,
                           "isMinimumDurationRestricted": false, "isMaximumDurationRestricted": false],
            "startDate": start, "endDate": end, "hasUndeterminedDuration": false,
        ]
    }

    private static func fillWorkout(_ r: inout [String: Any], _ type: Double, _ start: Double, _ end: Double, energy: Double?, distance: Double?) {
        r["workoutActivityType"] = type
        r["duration"] = ["unit": "s", "quantity": (end - start) / 1000]
        r["totalEnergyBurned"] = energy.map { ["unit": "kcal", "quantity": $0] as Any } ?? NSNull()
        r["totalDistance"] = distance.map { ["unit": "m", "quantity": $0] as Any } ?? NSNull()
        r["totalSwimmingStrokeCount"] = NSNull()
        r["totalFlightsClimbed"] = NSNull()
        r["events"] = [[String: Any]]()
        r["activities"] = [[String: Any]]()
    }

    private func add(_ record: [String: Any], workout: UUID? = nil) {
        revision += 1
        entries.append(Entry(record: record, revision: revision, workout: workout))
    }

    // MARK: answering

    private static func identifier(_ r: [String: Any]) -> String {
        (r["sampleType"] as? [String: Any])?["identifier"] as? String ?? ""
    }

    private static func source(_ r: [String: Any]) -> [String: Any] {
        ((r["sourceRevision"] as? [String: Any])?["source"] as? [String: Any]) ?? [:]
    }

    private static func bundle(_ r: [String: Any]) -> String { source(r)["bundleIdentifier"] as? String ?? "" }
    private static func uuid(_ e: Entry) -> UUID? { (e.record["uuid"] as? String).flatMap(UUID.init(uuidString:)) }
    private static func start(_ e: Entry) -> Double { e.record["startDate"] as? Double ?? 0 }
    private static func end(_ e: Entry) -> Double { e.record["endDate"] as? Double ?? 0 }

    private func shared(_ id: String) -> Bool {
        (facts["healthkit.read.\(id)"]?["shared"] as? Bool) ?? (told["healthkit.read.\(id)"] != "denied")
    }

    private func since(_ id: String) -> Double? {
        facts["healthkit.read.\(id)"]?["since"] as? Double
    }

    /// The samples of `id` a read with `args` sees: those the app wrote, and
    /// the rest where the person shared the type; none before the limited
    /// window or after the agent's `now`.
    private func visible(_ id: String, _ args: [String: Any]) throws -> [Entry] {
        let match = try filter(Convert.record(args, "filter"), workouts: id == Identifiers.workout)
        let shared = self.shared(id), since = self.since(id)
        return entries.filter { e in
            guard Self.identifier(e.record) == id, Self.bundle(e.record) == Self.appBundle || shared else { return false }
            if let since, Self.end(e) < since { return false }
            if let now, Self.start(e) >= now { return false }
            return match?(e) ?? true
        }
    }

    private func sorted(_ list: [Entry], _ args: [String: Any]) throws -> [[String: Any]] {
        let ascending = Convert.bool(args, "ascending") ?? false
        let records = list.sorted { ascending ? Self.start($0) < Self.start($1) : Self.start($0) > Self.start($1) }.map(\.record)
        return try Convert.limit(args).map { Array(records.prefix($0)) } ?? records
    }

    /// A page after `anchor` (a revision): the samples written since, and
    /// the deletions of `id` since; a read with no anchor sees no deletions.
    private func anchoredPage(_ id: String, _ args: [String: Any], key: String = "samples",
                              _ map: ([String: Any]) -> [String: Any] = { $0 }) throws -> [String: Any] {
        var after: Int?
        if let text = Convert.optionalString(args, "anchor"), !text.isEmpty {
            guard let n = Int(text) else { throw Failure.type("`anchor` is not one this package answered") }
            after = n
        }
        var page = try visible(id, args).filter { $0.revision > after ?? 0 }.sorted { $0.revision < $1.revision }
        // A page the limit cut ends at its last sample; a whole one at now.
        var last = revision
        if let limit = try Convert.limit(args), page.count > limit {
            page = Array(page.prefix(limit))
            last = page[limit - 1].revision
        }
        let gone = after.map { a in deleted.filter { $0.id == id && $0.revision > a && $0.revision <= last } } ?? []
        return [key: page.map { map($0.record) }, "deletedSamples": gone.map { ["uuid": $0.uuid, "metadata": [[String: Any]]()] },
                "newAnchor": String(last)]
    }

    /// A quantity record in `unit`, converted by HealthKit's own arithmetic.
    private static func inUnit(_ r: [String: Any], _ unit: HKUnit) -> [String: Any] {
        guard let from = (r["unit"] as? String).flatMap(Units.parse), let value = r["quantity"] as? Double,
              from.unitString != unit.unitString, HKQuantity(unit: from, doubleValue: 0).is(compatibleWith: unit) else { return r }
        var out = r
        out["quantity"] = HKQuantity(unit: from, doubleValue: value).doubleValue(for: unit)
        out["unit"] = unit.unitString
        return out
    }

    private static func canonical(_ id: String) -> HKUnit { Tables.canonicalUnits[id].flatMap(Units.parse) ?? .count() }

    /// The unit a read names, checked against its type as HealthKit's path checks it, or the type's canonical one.
    private func unit(_ args: [String: Any], _ id: String) throws -> HKUnit {
        guard let type = Identifiers.quantityType(id) else { throw Failure("NotSupportedError", "no quantity type \(id) on this OS") }
        return try Convert.unit(args, for: type) ?? Self.canonical(id)
    }

    func answer(_ name: String, _ args: [String: Any]) async throws -> Any {
        try lock.withLock { try answerNow(name, args) }
    }

    private func answerNow(_ name: String, _ args: [String: Any]) throws -> Any {
        let mine = Self.revision(Self.mine)
        switch name {
        case "isHealthDataAvailable", "isProtectedDataAvailable": return true
        case "authorizationStatusFor":
            let id = try Identifiers.statusIdentifier(args)
            switch told["healthkit.share.\(id)"] {
            case "granted", "unknown": return 2.0
            case "denied": return 1.0
            default: return 0.0
            }
        case "getRequestStatusForAuthorization":
            let (share, read) = try Writes.authorization(args)
            let names = share.map { "healthkit.share.\($0)" } + read.map { "healthkit.read.\($0)" }
            return names.contains { (told[$0] ?? "prompt") == "prompt" } ? 1.0 : 2.0
        case "getEarliestAuthorizedSampleDates":
            return Convert.strings(args, "identifiers").map { ["identifier": $0, "date": since($0).map { $0 as Any } ?? NSNull()] }
        case "getPreferredUnits":
            return Convert.strings(args, "identifiers").compactMap { id in Tables.canonicalUnits[id].map { ["typeIdentifier": id, "unit": $0] } }
        case "currentAppSource": return Self.mine
        case "requestAuthorization":
            let (share, read) = try Writes.authorization(args)
            guard !share.isEmpty || !read.isEmpty else { throw Failure.type("name a type in `toShare` or `toRead`") }
            return true
        case "requestMedicationsAuthorization": return true
        case "requestPerObjectReadAuthorization": return NSNull()
        // A characteristic the person did not share reads as not set, as HealthKit answers it.
        case "getBiologicalSex": return characteristic("BiologicalSex", "biologicalSex")
        case "getBloodType": return characteristic("BloodType", "bloodType")
        case "getFitzpatrickSkinType": return characteristic("FitzpatrickSkinType", "fitzpatrickSkinType")
        case "getWheelchairUse": return characteristic("WheelchairUse", "wheelchairUse")
        case "getDateOfBirth":
            guard shared("HKCharacteristicTypeIdentifierDateOfBirth") else { return NSNull() }
            return Self.time(characteristics["dateOfBirth"]) ?? NSNull()
        case "querySources":
            var seen: [String: [String: Any]] = [:]
            for e in try visible(try Convert.string(args, "identifier"), args) { seen[Self.bundle(e.record)] = Self.source(e.record) }
            return seen.keys.sorted().compactMap { seen[$0] }
        case "queryQuantitySamples":
            let id = try Convert.string(args, "identifier"), unit = try unit(args, id)
            return try sorted(try visible(id, args), args).map { Self.inUnit($0, unit) }
        case "queryQuantitySamplesWithAnchor":
            let id = try Convert.string(args, "identifier"), unit = try unit(args, id)
            return try anchoredPage(id, args) { Self.inUnit($0, unit) }
        case "queryStatisticsForQuantity", "queryStatisticsForQuantitySeparateBySource",
             "queryStatisticsCollectionForQuantity", "queryStatisticsCollectionForQuantitySeparateBySource":
            return try statistics(name, args)
        case "queryCategorySamples", "queryCorrelationSamples":
            return try sorted(try visible(try Convert.string(args, "identifier"), args), args)
        case "queryCategorySamplesWithAnchor":
            return try anchoredPage(try Convert.string(args, "identifier"), args)
        case "queryCorrelationSamplesWithAnchor":
            return try anchoredPage(try Convert.string(args, "identifier"), args, key: "correlations")
        case "queryWorkoutSamples": return try sorted(try visible(Identifiers.workout, args), args)
        case "queryWorkoutSamplesWithAnchor": return try anchoredPage(Identifiers.workout, args, key: "workouts")
        case "queryStateOfMindSamples": return try sorted(try visible(Identifiers.stateOfMind, args), args)
        case "queryStateOfMindSamplesWithAnchor": return try anchoredPage(Identifiers.stateOfMind, args)
        case "getWorkoutRoutes", "getAllWorkoutStatistics":
            try workout(args)
            return [[String: Any]]()
        case "getWorkoutPlan", "getWorkoutStatistic":
            try workout(args)
            return NSNull()
        case "saveWorkoutRoute":
            try workout(args)
            return true
        case "queryHeartbeatSeriesSamples", "queryElectrocardiogramSamples", "queryMedications", "queryMedicationEvents",
             "queryActivitySummary":
            return [[String: Any]]()
        case "queryHeartbeatSeriesSamplesWithAnchor", "queryElectrocardiogramSamplesWithAnchor", "queryMedicationEventsWithAnchor":
            return ["samples": [[String: Any]](), "deletedSamples": [[String: Any]](), "newAnchor": String(revision)]
        case "saveQuantitySample":
            let (sample, unit) = try Writes.quantitySample(args)
            return added(Convert.quantitySample(sample, unit, revision: mine))
        case "saveCategorySample":
            return added(Convert.categorySample(try Writes.categorySample(args), revision: mine))
        case "saveCorrelationSample":
            let c = try Writes.correlation(args)
            let types = c.objects.compactMap { ($0 as? HKQuantitySample)?.quantityType }
            let r = Convert.correlation(c, Dictionary(types.map { ($0, Self.canonical($0.identifier)) }, uniquingKeysWith: { a, _ in a }),
                                        revision: mine)
            // HealthKit stores the samples a correlation holds as samples of their own too.
            for s in (r["quantitySamples"] as? [[String: Any]] ?? []) + (r["categorySamples"] as? [[String: Any]] ?? []) { add(s) }
            return added(r)
        case "saveStateOfMindSample":
            guard #available(iOS 18.0, *) else { throw Failure("NotSupportedError", "State of mind needs iOS 18") }
            return added(Convert.stateOfMind(try Writes.stateOfMind(args), revision: mine))
        case "saveWorkoutSample":
            let activity = try Writes.activityType(args)
            let (start, end) = try Writes.dates(args)
            let metadata = try Writes.metadata(args)
            let samples = try Convert.records(args, "quantities").map { try Writes.quantitySample($0, metadata: metadata) }
            let uuid = UUID()
            var r = Self.base(Identifiers.workout, Convert.ms(start), Convert.ms(end), uuid.uuidString, source: Self.mine)
            let totals = Convert.record(args, "totals") ?? [:]
            Self.fillWorkout(&r, Double(activity.rawValue), Convert.ms(start), Convert.ms(end),
                             energy: Convert.optionalNumber(totals, "energyBurned"), distance: Convert.optionalNumber(totals, "distance"))
            r["metadata"] = Convert.metadata(metadata)
            for (s, unit) in samples { add(Convert.quantitySample(s, unit, revision: mine), workout: uuid) }
            return added(r)
        case "deleteObjects":
            let id = try Convert.string(args, "identifier")
            guard Identifiers.sampleType(id) != nil else { throw Failure("NotSupportedError", "no sample type \(id) on this OS") }
            guard let match = try filter(Convert.record(args, "filter"), workouts: false) else {
                throw Failure.type("a delete names a `filter`")
            }
            // HealthKit deletes only what this app wrote.
            let gone = Set(entries.filter { Self.identifier($0.record) == id && Self.bundle($0.record) == Self.appBundle && match($0) }
                .map(\.revision))
            for e in entries where gone.contains(e.revision) {
                revision += 1
                deleted.append((e.record["uuid"] as? String ?? "", id, revision))
            }
            entries.removeAll { gone.contains($0.revision) }
            return Double(gone.count)
        case "startWatchAppWithWorkoutConfiguration": return true
        default: throw Failure("NotSupportedError", "\(name) is not a name of this package")
        }
    }

    /// The workout `workoutUuid` names, as HealthKit's path finds it.
    private func workout(_ args: [String: Any]) throws {
        let id = try Convert.string(args, "workoutUuid")
        guard let uuid = UUID(uuidString: id) else { throw Failure.type("`workoutUuid` \(id) is not a UUID") }
        guard entries.contains(where: { Self.identifier($0.record) == Identifiers.workout && Self.uuid($0) == uuid }) else {
            throw Failure("NotFoundError", "no workout \(id)")
        }
    }

    private func added(_ record: [String: Any]) -> [String: Any] {
        add(record)
        return record
    }

    private func characteristic(_ type: String, _ key: String) -> Double {
        guard shared("HKCharacteristicTypeIdentifier\(type)") else { return 0 }
        return (characteristics[key] as? NSNumber)?.doubleValue ?? 0
    }

    private static var mine: [String: Any] {
        ["name": Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "App", "bundleIdentifier": appBundle]
    }

    // MARK: filters

    /// A `filter` over the store's samples, combined as HealthKit's predicates are; nil where it names nothing.
    private func filter(_ f: [String: Any]?, workouts: Bool) throws -> Match? {
        try Predicates.combine(f, workouts: workouts, base: { try self.base($0, workouts: workouts) },
                               and: { ms in ms.isEmpty ? nil : { e in ms.allSatisfy { $0(e) } } },
                               or: { ms in ms.isEmpty ? nil : { e in ms.contains { $0(e) } } },
                               not: { m in { !m($0) } })
    }

    /// One base filter's parts, as `Predicates.base` builds them.
    private func base(_ f: [String: Any], workouts: Bool) throws -> Match? {
        var parts: [Match] = []
        if let id = f["uuid"] as? String {
            guard let uuid = UUID(uuidString: id) else { throw Failure.type("`uuid` \(id) is not a UUID") }
            parts.append { Self.uuid($0) == uuid }
        }
        if f["uuids"] is [Any] {
            let uuids = Set(Convert.strings(f, "uuids").compactMap(UUID.init(uuidString:)))
            parts.append { Self.uuid($0).map(uuids.contains) ?? false }
        }
        if let d = Convert.record(f, "date") {
            let strictStart = Convert.bool(d, "strictStartDate") == true, strictEnd = Convert.bool(d, "strictEndDate") == true
            let from = Convert.optionalNumber(d, "startDate"), to = Convert.optionalNumber(d, "endDate")
            parts.append { e in
                if let from, strictStart ? Self.start(e) < from : Self.end(e) <= from { return false }
                if let to, strictEnd ? Self.end(e) > to : Self.start(e) >= to { return false }
                return true
            }
        }
        if let m = try Predicates.metadata(Convert.record(f, "metadata")) {
            parts.append { e in
                guard let entry = (e.record["metadata"] as? [[String: Any]] ?? []).first(where: { $0["key"] as? String == m.key }) else { return false }
                return m.value.map { Self.compare(Convert.metadataValue(entry), m.op, $0) } ?? true
            }
        }
        if let id = f["workoutUuid"] as? String {
            guard let w = UUID(uuidString: id), entries.contains(where: { Self.identifier($0.record) == Identifiers.workout && Self.uuid($0) == w })
            else { throw Failure("NotFoundError", "no workout \(id)") }
            parts.append { $0.workout == w }
        }
        if f["sourceBundleIdentifiers"] is [Any] {
            let bundles = Set(Convert.strings(f, "sourceBundleIdentifiers"))
            parts.append { bundles.contains(Self.bundle($0.record)) }
        }
        if workouts {
            if let type = try Predicates.activityType(f) {
                parts.append { $0.record["workoutActivityType"] as? Double == Double(type.rawValue) }
            }
            if let d = try Predicates.duration(f) {
                parts.append { e in Self.compare(NSNumber(value: (Self.end(e) - Self.start(e)) / 1000), d.op, NSNumber(value: d.seconds)) }
            }
        }
        return parts.isEmpty ? nil : { e in parts.allSatisfy { $0(e) } }
    }

    /// `a op b` by NSComparisonPredicate's own rules, for two values of one kind; false across kinds.
    private static func compare(_ a: Any?, _ op: NSComparisonPredicate.Operator, _ b: Any) -> Bool {
        guard let a, (a is String && b is String) || (a is Date && b is Date) || (a is NSNumber && b is NSNumber) else { return false }
        return NSComparisonPredicate(leftExpression: NSExpression(forConstantValue: a), rightExpression: NSExpression(forConstantValue: b),
                                     modifier: .direct, type: op).evaluate(with: nil)
    }

    // MARK: statistics

    private func statistics(_ name: String, _ args: [String: Any]) throws -> Any {
        let id = try Convert.string(args, "identifier")
        let unit = try unit(args, id)
        guard let type = Identifiers.quantityType(id) else { throw Failure("NotSupportedError", "no quantity type \(id) on this OS") }
        let words = Set(Convert.strings(args, "statistics"))
        let samples = try visible(id, args).map { Self.inUnit($0.record, unit) }
        let separate = name.hasSuffix("SeparateBySource"), collection = name.contains("Collection")
        let cumulative = type.aggregationStyle == .cumulative
        func stats(_ list: [[String: Any]], _ from: Double?, _ to: Double?, by: [String: Any]?) -> [String: Any] {
            let values = list.compactMap { $0["quantity"] as? Double }
            let q = { (v: Double?) -> Any in v.map { ["unit": unit.unitString, "quantity": $0] as Any } ?? NSNull() }
            let recent = list.max { ($0["endDate"] as? Double ?? 0) < ($1["endDate"] as? Double ?? 0) }
            var out: [String: Any] = [
                "sumQuantity": q(words.contains("cumulativeSum") && cumulative && !values.isEmpty ? values.reduce(0, +) : nil),
                "averageQuantity": q(words.contains("discreteAverage") && !cumulative && !values.isEmpty
                                     ? values.reduce(0, +) / Double(values.count) : nil),
                "minimumQuantity": q(words.contains("discreteMin") && !cumulative ? values.min() : nil),
                "maximumQuantity": q(words.contains("discreteMax") && !cumulative ? values.max() : nil),
                "mostRecentQuantity": q(words.contains("mostRecent") ? recent?["quantity"] as? Double : nil),
                "mostRecentQuantityDateInterval": words.contains("mostRecent") && recent != nil
                    ? ["from": recent?["startDate"] ?? 0, "to": recent?["endDate"] ?? 0] : NSNull(),
                "duration": words.contains("duration") && !list.isEmpty
                    ? ["unit": "s", "quantity": list.reduce(0.0) { $0 + (($1["endDate"] as? Double ?? 0) - ($1["startDate"] as? Double ?? 0)) / 1000 }]
                    : NSNull(),
                "startDate": Convert.opt(from ?? list.compactMap { $0["startDate"] as? Double }.min()),
                "endDate": Convert.opt(to ?? list.compactMap { $0["endDate"] as? Double }.max()),
            ]
            if let by { out["source"] = by } else {
                var seen: [String: [String: Any]] = [:]
                for r in list { seen[Self.bundle(r)] = Self.source(r) }
                out["sources"] = seen.keys.sorted().compactMap { seen[$0] }
            }
            return out
        }
        func bySource(_ list: [[String: Any]], _ from: Double?, _ to: Double?) -> [[String: Any]] {
            let groups = Dictionary(grouping: list, by: Self.bundle)
            return groups.keys.sorted().compactMap { k in groups[k].map { stats($0, from, to, by: Self.source($0[0])) } }
        }
        guard collection else {
            if separate { return samples.isEmpty ? [[String: Any]]() : bySource(samples, nil, nil) }
            return samples.isEmpty ? Convert.emptyStatistics() : stats(samples, nil, nil, by: nil)
        }
        // Intervals from the anchor in the session's zone, over the samples' span; only those holding a sample.
        let anchor = try Convert.number(args, "anchorDate")
        let step = try Convert.interval(args)
        let starts = samples.compactMap { $0["startDate"] as? Double }
        guard let first = starts.min(), let last = starts.max() else { return [[String: Any]]() }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        var at = Convert.date(anchor)
        var guardCount = 0
        while Convert.ms(at) > first, let back = calendar.date(byAdding: step.negated, to: at), guardCount < 10_000 {
            at = back
            guardCount += 1
        }
        var out: [[String: Any]] = []
        while Convert.ms(at) <= last, let next = calendar.date(byAdding: step, to: at), guardCount < 20_000 {
            let (from, to) = (Convert.ms(at), Convert.ms(next))
            let inside = samples.filter { ($0["startDate"] as? Double ?? 0) >= from && ($0["startDate"] as? Double ?? 0) < to }
            if !inside.isEmpty { out += separate ? bySource(inside, from, to) : [stats(inside, from, to, by: nil)] }
            at = next
            guardCount += 1
        }
        return out
    }
}

private extension DateComponents {
    var negated: DateComponents {
        var c = DateComponents()
        c.minute = minute.map { -$0 }
        c.hour = hour.map { -$0 }
        c.day = day.map { -$0 }
        c.month = month.map { -$0 }
        c.year = year.map { -$0 }
        return c
    }
}
