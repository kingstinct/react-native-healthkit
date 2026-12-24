// @kingstinct/exact-healthkit on iOS: every name of the interface, answered
// through one `HKHealthStore` (`Live`), or under the agent from its store
// (`AgentStore`), which the package is its own substitute for.
//
// - A live read starts one `HKObserverQuery` per sample type it reads; a
//   change re-asks every reader of that type, at most four times a second.
//   The query stops when the type's last reader (a name and its arguments)
//   is released.
// - A return to the foreground, and an answered authorization request,
//   re-ask the status reads: a person may have changed access in Settings.
// - `HealthKitModule.hatch` is given the store once, when it is made, for
//   what the interface does not carry.
import ExactPackage
import Foundation
import HealthKit
import UIKit

public final class HealthKitModule: ExactPackage {
    /// The app's access hatch: given the store once, when it is made.
    public static var hatch: ((HKHealthStore) -> Void)?

    /// The topic prefix the runner names this package's reads by.
    private static let topic = "exact-healthkit"

    /// The sends after which access may have changed.
    private static let authorizations: Set<String> = [
        "requestAuthorization", "requestPerObjectReadAuthorization", "requestMedicationsAuthorization",
    ]

    /// A live read: its name and its arguments, as the runner groups them.
    private struct Reader: Hashable {
        let name: String
        let group: String
    }

    private let context: ExactPackageContext
    private lazy var store: HKHealthStore = {
        let s = HKHealthStore()
        Self.hatch?(s)
        return s
    }()
    private lazy var live = Live(store: store)
    private lazy var agentStore = AgentStore()
    private var backend: Backend { context.agent ? agentStore : live }

    /// Each observed type's query and its readers.
    private var observers: [String: (query: HKObserverQuery, readers: Set<Reader>)] = [:]
    /// Reads asked under the agent, re-asked after a write there.
    private var agentReaders: Set<Reader> = []
    private var agentReads: Set<String> { Set(agentReaders.map(\.name)) }
    private var pending: Set<String> = []
    private var announcing = false
    private var shown = true
    private var protectedData: [NSObjectProtocol] = []

    public init(context: ExactPackageContext) { self.context = context }

    public func later(_ name: String, _ args: [String: Any], preferred: Any?, reply: @escaping ([String: Any]) -> Void) {
        let main: ([String: Any]) -> Void = { out in DispatchQueue.main.async { reply(out) } }
        do {
            if let value = try Self.common(name, args) { return main(Self.wrap(value)) }
        } catch {
            return main(Failure.from(error).reply)
        }
        guard context.agent || name == "isHealthDataAvailable" || HKHealthStore.isHealthDataAvailable() else {
            return main(["error": "NotSupportedError", "message": "Health data is not available on this device"])
        }
        observe(name, args)
        let backend = self.backend, context = self.context
        let after: () -> Void = { [weak self] in self?.answered(name) }
        Task {
            do {
                let value = try await backend.answer(name, args)
                main(Self.wrap(value))
                DispatchQueue.main.async(execute: after)
            } catch {
                context.log("healthkit: \(name) failed: \(error)")
                main(Failure.from(error).reply)
            }
        }
    }

    /// The names answered from HealthKit's types alone, alike live and under the agent.
    private static func common(_ name: String, _ args: [String: Any]) throws -> Any? {
        switch name {
        case "isObjectTypeAvailable": return Identifiers.objectType(try Convert.string(args, "identifier")) != nil
        case "areObjectTypesAvailable":
            return Convert.strings(args, "identifiers").map { ["identifier": $0, "available": Identifiers.objectType($0) != nil] }
        case "isQuantityCompatibleWithUnit":
            guard let type = Identifiers.quantityType(try Convert.string(args, "identifier")),
                  let unit = Units.parse(try Convert.string(args, "unit")) else { return false }
            return type.is(compatibleWith: unit)
        default: return nil
        }
    }

    /// An answer as the runner takes it: an object as it is, anything else boxed.
    private static func wrap(_ value: Any) -> [String: Any] {
        if let object = value as? [String: Any] { return object }
        return ["exact:answer": value]
    }

    /// After a send: the reads it may have changed are asked again.
    private func answered(_ name: String) {
        if Self.authorizations.contains(name) {
            announce(Tables.statusNames.union(observers.values.flatMap { $0.readers.map(\.name) }).union(agentReads))
        } else if context.agent, Tables.writes.contains(name) {
            // The agent's store has no observer queries: a write re-asks every read it served.
            announce(agentReads)
        }
    }

    /// The runner's argument group for `args`: its fields that are not null, as JSON.
    private static func group(_ args: [String: Any]) -> String {
        let kept = args.filter { !($0.value is NSNull) }
        guard let data = try? JSONSerialization.data(withJSONObject: kept, options: [.sortedKeys]) else { return "" }
        return String(decoding: data, as: UTF8.self)
    }

    // MARK: change

    /// Start what tells a live read `name` that its answer changed.
    private func observe(_ name: String, _ args: [String: Any]) {
        if name == "isProtectedDataAvailable", protectedData.isEmpty, !context.agent {
            let center = NotificationCenter.default
            for n in [UIApplication.protectedDataDidBecomeAvailableNotification, UIApplication.protectedDataWillBecomeUnavailableNotification] {
                protectedData.append(center.addObserver(forName: n, object: nil, queue: .main) { [weak self] _ in
                    self?.announce(["isProtectedDataAvailable"])
                })
            }
        }
        let id = Tables.fixedTypes[name] ?? (Tables.identifiedReads.contains(name) ? args["identifier"] as? String : nil)
        guard let id else { return }
        let reader = Reader(name: name, group: Self.group(args))
        if context.agent {
            agentReaders.insert(reader)
            return
        }
        if let observer = observers[id] {
            observers[id] = (observer.query, observer.readers.union([reader]))
            return
        }
        guard let type = Identifiers.sampleType(id) else { return }
        let query = HKObserverQuery(sampleType: type, predicate: nil) { [weak self] query, completion, error in
            completion()
            DispatchQueue.main.async {
                guard let self, let observer = self.observers[id], observer.query === query else { return }
                // A query an error stopped is dropped: the next read starts another.
                guard error == nil else {
                    self.store.stop(query)
                    self.observers[id] = nil
                    return
                }
                self.announce(Set(observer.readers.map(\.name)))
            }
        }
        observers[id] = (query, [reader])
        store.execute(query)
    }

    /// Re-ask every reader of `names`, coalesced to four times a second.
    /// A plain `after`: under the agent a settle waits for the re-ask.
    private func announce(_ names: Set<String>) {
        pending.formUnion(names)
        guard !announcing else { return }
        announcing = true
        context.after(250) { [weak self] in
            guard let self else { return }
            self.announcing = false
            let names = self.pending
            self.pending = []
            for name in names.sorted() { self.context.changed("\(Self.topic).\(name)") }
        }
    }

    /// Drop the readers `gone` picks; a type's query stops with its last reader.
    private func drop(_ gone: (Reader) -> Bool) {
        agentReaders = agentReaders.filter { !gone($0) }
        for (id, observer) in observers {
            let readers = observer.readers.filter { !gone($0) }
            if readers.isEmpty {
                store.stop(observer.query)
                observers[id] = nil
            } else {
                observers[id] = (observer.query, readers)
            }
        }
    }

    public func release(_ name: String) {
        drop { $0.name == name }
        if name == "isProtectedDataAvailable" {
            protectedData.forEach(NotificationCenter.default.removeObserver)
            protectedData = []
        }
    }

    public func release(_ name: String, args: [String: Any]) {
        let reader = Reader(name: name, group: Self.group(args))
        drop { $0 == reader }
    }

    public func foreground(_ shown: Bool) {
        defer { self.shown = shown }
        if shown, !self.shown { announce(Tables.statusNames) }
    }

    public func destroy(_ done: @escaping () -> Void) {
        for observer in observers.values { store.stop(observer.query) }
        observers = [:]
        protectedData.forEach(NotificationCenter.default.removeObserver)
        protectedData = []
        done()
    }

    // MARK: the agent

    public func permissions(_ states: [String: String]) {
        agentStore.tell(states)
        announce(Tables.statusNames.union(agentReads))
    }

    public func preferred(_ values: [String: Any]) {
        guard context.agent else { return }
        agentStore.prefer(facts: (values["facts"] as? [String: Any] ?? [:]).compactMapValues { $0 as? [String: Any] },
                          now: values["now"] as? String)
        if let name = values["store"] as? String {
            let inline = name.trimmingCharacters(in: .whitespaces).hasPrefix("{")
            let file = inline ? name : (name as NSString).lastPathComponent
            let label = inline ? "inline" : file
            context.log(agentStore.load(file) ? "healthkit: store \(label)" : "healthkit: no fixture \(label)")
        }
        // On the next turn: the drive's clock says when readers ask again.
        DispatchQueue.main.async { [self] in
            for name in agentReads.union(Tables.statusNames).sorted() { context.changed("\(Self.topic).\(name)") }
        }
    }
}
