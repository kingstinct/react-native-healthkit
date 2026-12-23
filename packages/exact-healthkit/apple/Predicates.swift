// A call's `filter` as an NSPredicate, as react-native-healthkit builds it:
// a base filter's parts are ANDed; `anyOf` ORs base filters, `allOf` ANDs
// them; for samples `noneOf` is NOT(AND(…)), for workouts AND(NOT(each)).
// A filter naming sources (by bundle identifier) or a workout (by uuid)
// needs those objects first, which `Resolved` fetches once per call. The
// agent's store combines its own parts the same way (`Predicates.combine`).
import Foundation
import HealthKit

struct Resolved {
    var sources: [String: HKSource] = [:]
    var workouts: [String: HKWorkout] = [:]

    /// Every source and workout `filter` names, fetched from `store`.
    static func fetch(_ filter: [String: Any]?, type: HKSampleType, store: HKHealthStore) async throws -> Resolved {
        var out = Resolved()
        guard let filter else { return out }
        let parts = [filter] + ["anyOf", "allOf", "noneOf"].flatMap { Convert.records(filter, $0) }
        let bundles = Set(parts.flatMap { Convert.strings($0, "sourceBundleIdentifiers") })
        let workoutIds = Set(parts.compactMap { $0["workoutUuid"] as? String })
        if !bundles.isEmpty {
            let all = try await HKSourceQueryDescriptor(predicate: .sample(type: type)).result(for: store)
            for s in all where bundles.contains(s.bundleIdentifier) { out.sources[s.bundleIdentifier] = s }
        }
        if !workoutIds.isEmpty {
            let uuids = Set(workoutIds.compactMap(UUID.init(uuidString:)))
            let found = try await HKSampleQueryDescriptor(predicates: [.workout(HKQuery.predicateForObjects(with: uuids))],
                                                          sortDescriptors: []).result(for: store)
            for w in found { out.workouts[w.uuid.uuidString] = w }
        }
        return out
    }
}

enum Predicates {
    /// The comparisons a filter may name; HealthKit raises for the others.
    private static let comparisons: Set<NSComparisonPredicate.Operator> = [
        .lessThan, .lessThanOrEqualTo, .greaterThan, .greaterThanOrEqualTo, .equalTo, .notEqualTo,
    ]
    /// `raw` as an operator a filter may name, or a TypeError naming `key`.
    static func comparison(_ raw: Double, _ key: String) throws -> NSComparisonPredicate.Operator {
        guard let op = NSComparisonPredicate.Operator(rawValue: try Convert.uint(raw, key)), comparisons.contains(op)
        else { throw Failure.type("`\(key)` \(raw) is not a comparison HealthKit takes") }
        return op
    }

    /// A metadata filter's key, and its comparison and value when it names one.
    static func metadata(_ m: [String: Any]?) throws -> (key: String, op: NSComparisonPredicate.Operator, value: Any?)? {
        guard let m, let key = m["withMetadataKey"] as? String else { return nil }
        let value = Convert.metadataValue(m)
        let op = try Convert.optionalNumber(m, "operatorType").map { try comparison($0, "operatorType") } ?? .equalTo
        return (key, op, value)
    }

    /// A workout filter's activity type.
    static func activityType(_ f: [String: Any], _ key: String = "workoutActivityType") throws -> HKWorkoutActivityType? {
        guard let raw = Convert.optionalNumber(f, key) else { return nil }
        guard let type = HKWorkoutActivityType(rawValue: try Convert.uint(raw, key)) else {
            throw Failure.type("`\(key)` \(raw) is not an HKWorkoutActivityType")
        }
        return type
    }

    /// A workout filter's duration comparison, in seconds.
    static func duration(_ f: [String: Any]) throws -> (op: NSComparisonPredicate.Operator, seconds: Double)? {
        guard let d = Convert.record(f, "duration") else { return nil }
        return (try comparison(try Convert.number(d, "predicateOperator"), "predicateOperator"), try Convert.number(d, "durationInSeconds"))
    }

    /// A whole filter from its base filters' parts: its own, and its anyOf,
    /// allOf and noneOf; nil where it names nothing.
    static func combine<P>(_ f: [String: Any]?, workouts: Bool, base: ([String: Any]) throws -> P?,
                           and: ([P]) -> P?, or: ([P]) -> P?, not: (P) -> P) throws -> P? {
        guard let f else { return nil }
        var parts: [P] = []
        if let p = try base(f) { parts.append(p) }
        if f["anyOf"] is [Any], let p = or(try Convert.records(f, "anyOf").compactMap(base)) { parts.append(p) }
        if f["allOf"] is [Any], let p = and(try Convert.records(f, "allOf").compactMap(base)) { parts.append(p) }
        if f["noneOf"] is [Any] {
            let each = try Convert.records(f, "noneOf").compactMap(base)
            if workouts {
                if let p = and(each.map(not)) { parts.append(p) }
            } else if let all = and(each) {
                parts.append(not(all))
            }
        }
        return and(parts)
    }

    private static func and(_ ps: [NSPredicate]) -> NSPredicate? {
        ps.count > 1 ? NSCompoundPredicate(andPredicateWithSubpredicates: ps) : ps.first
    }

    private static func or(_ ps: [NSPredicate]) -> NSPredicate? {
        ps.count > 1 ? NSCompoundPredicate(orPredicateWithSubpredicates: ps) : ps.first
    }

    static func date(_ d: [String: Any]?) -> NSPredicate? {
        guard let d else { return nil }
        var options: HKQueryOptions = []
        if Convert.bool(d, "strictStartDate") == true { options.insert(.strictStartDate) }
        if Convert.bool(d, "strictEndDate") == true { options.insert(.strictEndDate) }
        return HKQuery.predicateForSamples(
            withStart: Convert.optionalNumber(d, "startDate").map(Convert.date),
            end: Convert.optionalNumber(d, "endDate").map(Convert.date), options: options)
    }

    /// One base filter's parts, ANDed.
    static func base(_ f: [String: Any], _ resolved: Resolved, workouts: Bool) throws -> NSPredicate? {
        var parts: [NSPredicate] = []
        if let id = f["uuid"] as? String {
            guard let uuid = UUID(uuidString: id) else { throw Failure.type("`uuid` \(id) is not a UUID") }
            parts.append(HKQuery.predicateForObject(with: uuid))
        }
        if f["uuids"] is [Any] {
            parts.append(HKQuery.predicateForObjects(with: Set(Convert.strings(f, "uuids").compactMap(UUID.init(uuidString:)))))
        }
        if let p = date(Convert.record(f, "date")) { parts.append(p) }
        if let m = try metadata(Convert.record(f, "metadata")) {
            parts.append(m.value.map { HKQuery.predicateForObjects(withMetadataKey: m.key, operatorType: m.op, value: $0) }
                ?? HKQuery.predicateForObjects(withMetadataKey: m.key))
        }
        if let id = f["workoutUuid"] as? String {
            guard let w = resolved.workouts[id] else { throw Failure("NotFoundError", "no workout \(id)") }
            parts.append(HKQuery.predicateForObjects(from: w))
        }
        if f["sourceBundleIdentifiers"] is [Any] {
            let sources = Set(Convert.strings(f, "sourceBundleIdentifiers").compactMap { resolved.sources[$0] })
            // A filter naming only sources that wrote nothing matches nothing.
            parts.append(sources.isEmpty ? HKQuery.predicateForObjects(with: Set<UUID>()) : HKQuery.predicateForObjects(from: sources))
        }
        if workouts {
            if let type = try activityType(f) { parts.append(HKQuery.predicateForWorkouts(with: type)) }
            if let d = try duration(f) { parts.append(HKQuery.predicateForWorkouts(with: d.op, duration: d.seconds)) }
        }
        return and(parts)
    }

    /// The predicate for `args["filter"]` over `type`, its objects fetched.
    static func of(_ args: [String: Any], type: HKSampleType, store: HKHealthStore, workouts: Bool = false) async throws -> NSPredicate? {
        let f = Convert.record(args, "filter")
        let resolved = try await Resolved.fetch(f, type: type, store: store)
        return try combine(f, workouts: workouts, base: { try base($0, resolved, workouts: workouts) }, and: and, or: or,
                           not: { NSCompoundPredicate(notPredicateWithSubpredicate: $0) })
    }
}
