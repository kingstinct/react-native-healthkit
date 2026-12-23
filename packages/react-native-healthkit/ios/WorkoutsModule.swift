import CoreLocation
import HealthKit
import NitroModules
import ReactNativeHealthkitCore

#if canImport(WorkoutKit)
import WorkoutKit
#endif

func mapLocations(from locations: [LocationForSaving]) -> [CLLocation] {
  return locations.compactMap { location in
    let latitude = location.latitude
    let longitude = location.longitude
    let altitude = location.altitude
    let horizontalAccuracy = location.horizontalAccuracy
    let verticalAccuracy = location.verticalAccuracy
    let course = location.course
    let speed = location.speed
    let timestamp = Date(epochMilliseconds: location.date)

    let clLocation = CLLocation(
      coordinate: CLLocationCoordinate2D(
        latitude: latitude,
        longitude: longitude
      ),
      altitude: altitude,
      horizontalAccuracy: horizontalAccuracy,
      verticalAccuracy: verticalAccuracy,
      course: course,
      speed: speed,
      timestamp: timestamp
    )

    return clLocation
  }
}

final class WorkoutsModule: HybridWorkoutsModuleSpec {
  func startWatchAppWithWorkoutConfiguration(workoutConfiguration: WorkoutConfiguration) -> any Promise<
    Bool
  > {
    let configuration = parseWorkoutConfiguration(workoutConfiguration)

    return .async {
      try await withCheckedThrowingContinuation { continuation in
        healthStore.startWatchApp(with: configuration) { success, error in
          DispatchQueue.main.async {
            if let error {
              continuation.resume(
                throwing: error
              )
            } else {
              continuation.resume(returning: success)
            }
          }
        }
      }
    }
  }

  func queryWorkoutSamples(options: WorkoutQueryOptions) -> any Promise<[any HybridWorkoutProxySpec]> {
    return .async {
      let predicate = createPredicateForWorkout(options.filter)
      return try await sampleQueryAsync(
        sampleType: .workoutType(),
        limit: options.limit,
        predicate: predicate,
        sortDescriptors: getSortDescriptors(ascending: options.ascending)
      ).compactMap { s in
        if let workout = s as? HKWorkout {
          return try WorkoutProxy.init(
            workout: workout
          )
        }
        return nil
      }

    }
  }

  func saveWorkoutSample(
    workoutActivityType: WorkoutActivityType,
    quantities: [QuantitySampleForSaving],
    startDate: Double,
    endDate: Double,
    totals: WorkoutTotals?,
    metadata: AnyJSON
  ) -> any Promise<any HybridWorkoutProxySpec> {
    return .async {
      let type = try initializeWorkoutActivityType(UInt(workoutActivityType.rawValue))

      let startDate = Date(epochMilliseconds: startDate)
      let endDate = Date(epochMilliseconds: endDate)

      // ensure that start date is before end date
      if startDate > endDate {
        throw runtimeErrorWithPrefix("endDate must not be less than startDate")
      }

      let metadataDeserialized = try deserializeMetadata(metadata)

      var totalEnergyBurned: HKQuantity?
      var totalDistance: HKQuantity?
      var totalSwimmingStrokeCount: HKQuantity?
      var totalFlightsClimbed: HKQuantity?
      // generating quantity samples
      let initializedSamples = try quantities.map { quantity in
        let type = try initializeQuantityType(quantity.quantityType.stringValue)
        let unitStr = quantity.unit
        let quantityVal = quantity.quantity
        let quantityStart = Date(epochMilliseconds: quantity.startDate)
        let quantityEnd = Date(epochMilliseconds: quantity.endDate)
        let unit = try parseUnitStringSafe(unitStr)
        let quantity = HKQuantity.init(unit: unit, doubleValue: quantityVal)

        if quantity.is(compatibleWith: HKUnit.kilocalorie()) {
          totalEnergyBurned = quantity
        }

        if quantity.is(compatibleWith: HKUnit.meter()) {
          totalDistance = quantity
        }

        if type.identifier == HKWorkoutSortIdentifierTotalSwimmingStrokeCount {
          totalSwimmingStrokeCount = quantity
        }

        if type.identifier == HKWorkoutSortIdentifierTotalFlightsClimbed {
          totalFlightsClimbed = quantity
        }

        return HKQuantitySample.init(
          type: type,
          quantity: quantity,
          start: quantityStart,
          end: quantityEnd,
          metadata: metadataDeserialized
        )
      }

      // if totals are provided override samples
      let rawTotalDistance = totals?.distance ?? 0.0
      let rawTotalEnergy = totals?.energyBurned ?? 0.0

      if rawTotalDistance != 0.0 {
        totalDistance = HKQuantity(unit: .meter(), doubleValue: rawTotalDistance)
      }
      if rawTotalEnergy != 0.0 {
        totalEnergyBurned = HKQuantity(unit: .kilocalorie(), doubleValue: rawTotalEnergy)
      }

      // creating workout
      var workout: HKWorkout?

      if totalSwimmingStrokeCount != nil {
        workout = HKWorkout.init(
          activityType: type,
          start: startDate,
          end: endDate,
          workoutEvents: nil,
          totalEnergyBurned: totalEnergyBurned,
          totalDistance: totalDistance,
          totalSwimmingStrokeCount: totalSwimmingStrokeCount,
          device: nil,
          metadata: metadataDeserialized
        )
      } else {
        if let totalFlightsClimbed = totalFlightsClimbed {
          workout = HKWorkout.init(
            activityType: type,
            start: startDate,
            end: endDate,
            workoutEvents: nil,
            totalEnergyBurned: totalEnergyBurned,
            totalDistance: totalDistance,
            totalFlightsClimbed: totalFlightsClimbed,
            device: nil,
            metadata: metadataDeserialized
          )
        }
      }

      if workout == nil {
        workout = HKWorkout.init(
          activityType: type,
          start: startDate,
          end: endDate,
          workoutEvents: nil,
          totalEnergyBurned: totalEnergyBurned,
          totalDistance: totalDistance,
          metadata: metadataDeserialized
        )
      }

      guard let workout = workout else {
        throw runtimeErrorWithPrefix("Failed to create workout")
      }
      try await withCheckedThrowingContinuation({ continuation in
        // saving workout, samples and route
        healthStore.save(workout) { (_: Bool, error: Error?) in
          DispatchQueue.main.async {
            if let error = error {
              return continuation.resume(throwing: error)
            } else if !initializedSamples.isEmpty {
              healthStore.add(initializedSamples, to: workout) { (_, error: Error?) in
                DispatchQueue.main.async {
                  if let error = error {
                    return continuation.resume(throwing: error)
                  }
                  return continuation.resume()
                }
              }
            } else {
              return continuation.resume()
            }
          }
        }
      }) as Void

      return try WorkoutProxy.init(
        workout: workout
      )
    }
  }

  func queryWorkoutSamplesWithAnchor(options: WorkoutQueryOptionsWithAnchor) -> any Promise<
    QueryWorkoutSamplesWithAnchorResponse
  > {
    return .async {
      let predicate = createPredicateForWorkout(options.filter)

      let response = try await sampleAnchoredQueryAsync(
        sampleType: .workoutType(),
        limit: options.limit,
        queryAnchor: options.anchor,
        predicate: predicate
      )

      let workoutProxies = try response.samples.compactMap { s in
        if let workout = s as? HKWorkout {
          return try WorkoutProxy.init(
            workout: workout
          )
        }
        return nil
      }

      return QueryWorkoutSamplesWithAnchorResponse(
        workouts: workoutProxies,
        deletedSamples: response.deletedSamples,
        newAnchor: response.newAnchor
      )
    }
  }
}
