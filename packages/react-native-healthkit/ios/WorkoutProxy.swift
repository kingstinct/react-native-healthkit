//
//  WorkoutProxy.swift
//  Pods
//
//  Created by Robert Herber on 2025-06-07.
//

import CoreLocation
import HealthKit
import NitroModules
import ReactNativeHealthkitCore

@available(iOS 17.0.0, *)
func getWorkoutPlanInternal(workout: HKWorkout) async throws -> WorkoutPlan? {
  let workoutPlan = try await workout.workoutPlan
  if let id = workoutPlan?.id.uuidString {
    if let activityType = workoutPlan?.workout.activity {
      let workoutPlan = WorkoutPlan(
        id: id,
        activityType: WorkoutActivityType.init(
          rawValue: Int32(activityType.rawValue)
        )!
      )

      return workoutPlan
    }
  }

  return nil
}

func getWorkoutRoutesInternal(
  workout: HKWorkout
) async throws -> [HKWorkoutRoute]? {
  let workoutPredicate = HKQuery.predicateForObjects(from: workout)

  let response = try await sampleAnchoredQueryAsync(
    sampleType: HKSeriesType.workoutRoute(),
    limit: Double(HKObjectQueryNoLimit),
    queryAnchor: nil,
    predicate: workoutPredicate
  )

  guard let routes = response.samples as? [HKWorkoutRoute] else {
    return nil
  }

  return routes
}

func getRouteLocations(
  route: HKWorkoutRoute
) async throws -> [CLLocation] {
  return try await withCheckedThrowingContinuation {
    (continuation: CheckedContinuation<[CLLocation], Error>) in
    var allLocations: [CLLocation] = []
    // HealthKit streams locations in batches through the same handler; make
    // sure the continuation is resumed exactly once whatever the sequence.
    var hasFinished = false
    let finish = { (result: Result<[CLLocation], Error>) in
      guard !hasFinished else {
        return
      }
      hasFinished = true
      continuation.resume(with: result)
    }

    let query = HKWorkoutRouteQuery(route: route) {
      (_, locationsOrNil, done, errorOrNil) in

      DispatchQueue.main.async {
        if let error = errorOrNil {
          return finish(.failure(error))
        }

        guard let currentLocationBatch = locationsOrNil else {
          return finish(.failure(runtimeErrorWithPrefix("Unexpected empty response")))
        }

        allLocations.append(contentsOf: currentLocationBatch)

        if done {
          finish(.success(allLocations))
        }
      }
    }

    healthStore.execute(query)
  }
}

func serializeLocation(location: CLLocation, previousLocation: CLLocation?)
  -> WorkoutRouteLocation {
  var distance: CLLocationDistance?
  if let previousLocation = previousLocation {
    distance = location.distance(from: previousLocation)
  } else {
    distance = nil
  }

  return WorkoutRouteLocation(
    altitude: location.altitude,
    course: location.course,
    date: location.timestamp,
    distance: distance,
    horizontalAccuracy: location.horizontalAccuracy,
    latitude: location.coordinate.latitude,
    longitude: location.coordinate.longitude,
    speed: location.speed,
    speedAccuracy: location.speedAccuracy,
    verticalAccuracy: location.verticalAccuracy
  )
}

func getSerializedWorkoutLocations(
  workout: HKWorkout
) async throws -> [WorkoutRoute] {
  let routes = try await getWorkoutRoutesInternal(
    workout: workout
  )

  var allRoutes: [WorkoutRoute] = []
  guard let _routes = routes else {
    throw runtimeErrorWithPrefix("Unexpected empty response")
  }
  for route in _routes {
    let routeMetadata = serializeMetadata(
      route.metadata
    )

    let routeCLLocations = try await getRouteLocations(
      route: route
    )

    let routeLocations = routeCLLocations.enumerated().map {
      (i, loc) in
      serializeLocation(
        location: loc,
        previousLocation: i == 0 ? nil : routeCLLocations[i - 1]
      )
    }

    allRoutes.append(
      WorkoutRoute(
        locations: routeLocations,
        HKMetadataKeySyncIdentifier: routeMetadata.isString(key: "HKMetadataKeySyncIdentifier")
          ? routeMetadata.getString(
            key: "HKMetadataKeySyncIdentifier"
          ) : nil,
        HKMetadataKeySyncVersion: routeMetadata.isDouble(key: "HKMetadataKeySyncVersion")
          ? routeMetadata.getDouble(
            key: "HKMetadataKeySyncVersion"
          ) : nil
      )
    )
  }
  return allRoutes
}

func saveWorkoutRouteInternal(
  workout: HKWorkout,
  locations: [LocationForSaving]
) async throws -> Bool {
  try await withCheckedThrowingContinuation { continuation in
    Task {
      do {
        // create CLLocations and return if locations are empty
        let clLocations = mapLocations(from: locations)
        let routeBuilder = HKWorkoutRouteBuilder(
          healthStore: healthStore,
          device: nil
        )
        try await routeBuilder.insertRouteData(clLocations)
        try await routeBuilder.finishRoute(with: workout, metadata: nil)

        return continuation.resume(returning: true)
      } catch {
        return continuation.resume(throwing: error)
      }
    }

  }
}

class WorkoutProxy: HybridWorkoutProxySpec {
  // Return a Promise instead of directly returning the value; wrap async logic.
  func getStatistic(quantityType: QuantityTypeIdentifier, unitOverride: String?) throws -> Promise<
    QueryStatisticsResponse?
  > {
    return Promise.async {
      if #available(iOS 16.0, *) {
        let type = try initializeQuantityType(quantityType.stringValue)
        if let stats = self.workout.statistics(for: type) {
          let unit = try await getUnitToUse(unitOverride: unitOverride, quantityType: type)
          return serializeStatistics(gottenStats: stats, unit: unit)
        }
      }
      return nil
    }
  }

  func getStatistics(units: [String: String]) -> Promise<WorkoutStatisticsBatch> {
    return Promise.async {
      var statistics: [String: QueryStatisticsResponse] = [:]
      var errors: [String: String] = [:]
      if #available(iOS 16.0, *) {
        for (identifier, requestedUnit) in units {
          do {
            let type = try initializeQuantityType(identifier)
            let unit = try await getUnitToUse(unitOverride: requestedUnit, quantityType: type)
            if let stats = self.workout.statistics(for: type) {
              statistics[identifier] = serializeStatistics(gottenStats: stats, unit: unit)
            }
          } catch {
            errors[identifier] = error.localizedDescription
          }
        }
      }
      return WorkoutStatisticsBatch(statistics: statistics, errors: errors)
    }
  }

  func getAllStatistics() -> Promise<[String: QueryStatisticsResponse]> {
    return Promise.async {
      var result: [String: QueryStatisticsResponse] = [:]
      if #available(iOS 16.0, *) {
        let statsMap = self.workout.allStatistics
        for (quantityType, stats) in statsMap {
          let unit = try await getUnitToUse(unitOverride: nil, quantityType: quantityType)
          let serialized = serializeStatistics(gottenStats: stats, unit: unit)
          result[quantityType.identifier] = serialized
        }
      }
      return result
    }
  }

  func toJSON(key: String?) throws -> WorkoutSample {
    if let key = key, !key.isEmpty {
      warnWithPrefix("WorkoutProxy does not support toJSON with key: \(key)")
    }

    return WorkoutSample(
      workoutActivityType: self.workoutActivityType,
      duration: self.duration,
      totalEnergyBurned: self.totalEnergyBurned,
      totalDistance: self.totalDistance,
      totalSwimmingStrokeCount: self.totalSwimmingStrokeCount,
      totalFlightsClimbed: self.totalFlightsClimbed,
      events: self.events,
      activities: self.activities,
      metadata: self.metadata,
      sampleType: self.sampleType,
      startDate: self.startDate,
      endDate: self.endDate,
      hasUndeterminedDuration: self.hasUndeterminedDuration,
      uuid: self.uuid,
      sourceRevision: self.sourceRevision,
      device: self.device
    )
  }

  var workoutPredicate: NSPredicate {
    let predicate = HKQuery.predicateForObjects(from: self.workout)
    return predicate
  }

  var uuid: String {
    return workout.uuid.uuidString
  }

  var device: Device? {
    if let hkDevice = workout.device {
      return Device(
        name: hkDevice.name,
        firmwareVersion: hkDevice.firmwareVersion,
        hardwareVersion: hkDevice.hardwareVersion,
        localIdentifier: hkDevice.localIdentifier,
        manufacturer: hkDevice.manufacturer,
        model: hkDevice.model,
        softwareVersion: hkDevice.softwareVersion,
        udiDeviceIdentifier: hkDevice.udiDeviceIdentifier
      )
    }
    return nil
  }

  var workoutActivityType: WorkoutActivityType {
    if let activityType = WorkoutActivityType.init(
      rawValue: Int32(workout.workoutActivityType.rawValue)
    ) {
      return activityType
    }

    warnWithPrefix(
      "Unknown workoutActivityType with rawValue: \(workout.workoutActivityType.rawValue), falling back to 'other'"
    )

    return WorkoutActivityType.other
  }

  var duration: Quantity {
    let quantity = HKQuantity(unit: .second(), doubleValue: workout.duration)

    let duration = serializeQuantityTyped(
      unit: .second(),
      quantity: quantity
    )

    return duration
  }

  var totalDistance: Quantity? {
    if let hkTotalDistance = workout.totalDistance {
      return Quantity(
        unit: "meters",
        quantity: hkTotalDistance.doubleValue(for: HKUnit.meter())
      )
    }
    return nil
  }

  var totalEnergyBurned: Quantity? {
    return serializeQuantityTyped(
      unit: HKUnit.kilocalorie(),
      quantityNullable: workout.totalEnergyBurned
    )
  }

  var totalSwimmingStrokeCount: Quantity? {
    return serializeQuantityTyped(
      unit: .count(),
      quantityNullable: workout.totalSwimmingStrokeCount
    )

  }

  var totalFlightsClimbed: Quantity? {
    if let hkTotalFlightsClimbed = workout.totalFlightsClimbed {
      return Quantity(
        unit: "count",
        quantity: hkTotalFlightsClimbed.doubleValue(for: HKUnit.count())
      )
    }
    return nil
  }

  var startDate: Date {
    return workout.startDate
  }

  var endDate: Date {
    return workout.endDate
  }

  var metadata: AnyMap {
    return serializeMetadata(workout.metadata)
  }

  var sourceRevision: SourceRevision {
    return serializeSourceRevision(workout.sourceRevision)
  }

  // BaseSample properties
  var sampleType: SampleType {
    return serializeSampleType(workout.sampleType)
  }

  var hasUndeterminedDuration: Bool {
    return workout.hasUndeterminedDuration
  }

  var events: [WorkoutEvent]? {
    if let hkWorkoutEvents = workout.workoutEvents {
      return hkWorkoutEvents.compactMap { event in
        if let type = WorkoutEventType.init(
          rawValue: Int32(event.type.rawValue)
        ) {
          return WorkoutEvent(
            type: type,
            startDate: event.dateInterval.start,
            endDate: event.dateInterval.end,
            metadata: serializeMetadata(event.metadata)
          )
        }
        warnWithPrefix(
          "Failed to initialize WorkoutEventType with rawValue: \(event.type.rawValue)"
        )
        return nil
      }
    }
    return nil
  }

  var activities: [WorkoutActivity]? {
    if #available(iOS 16.0, *) {
      let hkActivities = workout.workoutActivities

      return hkActivities.map { activity in
        let rawActivityType = activity.workoutConfiguration.activityType.rawValue
        let activityType = Int32(exactly: rawActivityType).flatMap {
          WorkoutActivityType.init(rawValue: $0)
        }

        if activityType == nil {
          warnWithPrefix(
            "Unknown workoutActivityType with rawValue: \(rawActivityType), falling back to 'other'"
          )
        }

        return WorkoutActivity(
          startDate: activity.startDate,
          endDate: activity.endDate ?? activity.startDate,
          uuid: activity.uuid.uuidString,
          duration: activity.duration,
          activityType: activityType ?? WorkoutActivityType.other
        )
      }
    }
    return nil
  }

  private let workout: HKWorkout

  init(workout: HKWorkout) {
    self.workout = workout
    // Computed here rather than lazily: proxies are created inside
    // `Promise.async` on a background executor, while Nitro reads `memorySize`
    // on the JS thread every time the proxy is converted to a JS object.
    self.memorySize = estimateWorkoutMemorySize(workout) + nitroHybridObjectOverheadBytes
  }

  /// Estimated heap footprint of the wrapped `HKWorkout` graph (events,
  /// activities, statistics, metadata), reported to Nitro so the JS garbage
  /// collector sees the native memory kept alive by each proxy. Nitro adds
  /// the Swift instance's own size on top. Rough by design: the goal is the
  /// right order of magnitude per workout, so hundreds of proxies from a query
  /// do not look like hundreds of empty objects.
  let memorySize: Int

  func getWorkoutPlan() throws -> Promise<WorkoutPlan?> {
    return Promise.async {
      if #available(iOS 17.0.0, *) {
        return try await getWorkoutPlanInternal(workout: self.workout)
      } else {
        warnWithPrefix("Workout plans are only available on iOS 17.0 or later")
        return nil
      }
    }
  }

  func saveWorkoutRoute(locations: [LocationForSaving]) -> Promise<Bool> {
    return Promise.async {
      return try await saveWorkoutRouteInternal(workout: self.workout, locations: locations)
    }
  }

  func getWorkoutRoutes() -> Promise<[WorkoutRoute]> {
    return Promise.async {
      return try await getSerializedWorkoutLocations(workout: self.workout)
    }
  }
}
