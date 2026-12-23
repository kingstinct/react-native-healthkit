import { jest, mock } from 'bun:test'

const mockModule = {
  queryWorkoutSamplesWithAnchor: jest.fn(),
  isHealthDataAvailable: jest.fn(),
  isHealthDataAvailableAsync: jest.fn(),
  isProtectedDataAvailable: jest.fn(),
  authorizationStatusFor: jest.fn(),
  requestAuthorization: jest.fn(),
  saveQuantitySample: jest.fn(),
  deleteQuantitySample: jest.fn(),
  deleteSamples: jest.fn(),
  deleteWorkoutSample: jest.fn(),
  disableAllBackgroundDelivery: jest.fn(),
  disableBackgroundDelivery: jest.fn(),
  enableBackgroundDelivery: jest.fn(),
  configureBackgroundTypes: jest.fn(),
  clearBackgroundTypes: jest.fn(),
  queryCategorySamplesWithAnchor: jest.fn(),
  queryQuantitySamplesWithAnchor: jest.fn(),
  getBiologicalSex: jest.fn(),
  getBloodType: jest.fn(),
  getDateOfBirth: jest.fn(),
  getFitzpatrickSkinType: jest.fn(),
  getPreferredUnits: jest.fn(),
  getRequestStatusForAuthorization: jest.fn(),
  getWheelchairUse: jest.fn(),
  getWorkoutRoutes: jest.fn(),
  queryCategorySamples: jest.fn(),
  queryCorrelationSamples: jest.fn(),
  queryHeartbeatSeriesSamples: jest.fn(),
  queryHeartbeatSeriesSamplesWithAnchor: jest.fn(),
  queryQuantitySamples: jest.fn(),
  querySources: jest.fn(),
  queryActivitySummary: jest.fn(),
  queryStatisticsForQuantity: jest.fn(),
  queryStatisticsCollectionForQuantity: jest.fn(),
  queryWorkoutSamples: jest.fn(),
  saveStateOfMindSample: jest.fn(),
  saveCategorySample: jest.fn(),
  saveCorrelationSample: jest.fn(),
  saveWorkoutSample: jest.fn(),
  subscribeToObserverQuery: jest.fn(),
  unsubscribeQuery: jest.fn(),
  saveWorkoutRoute: jest.fn(),
  getWorkoutPlanById: jest.fn(),
  startWatchAppWithWorkoutConfiguration: jest.fn(),
  deleteObjects: jest.fn(),
  isQuantityCompatibleWithUnit: jest.fn(),
  isObjectTypeAvailable: jest.fn(),
  isObjectTypeAvailableAsync: jest.fn(),
  areObjectTypesAvailable: jest.fn(),
  areObjectTypesAvailableAsync: jest.fn(),
  getEarliestAuthorizedSampleDates: jest.fn(),
  queryStateOfMindSamples: jest.fn(),
  queryMedicationEvents: jest.fn(),
  queryMedicationEventsWithAnchor: jest.fn(),
  queryStatisticsForQuantitySeparateBySource: jest.fn(),
  queryStatisticsCollectionForQuantitySeparateBySource: jest.fn(),
  queryCorrelationSamplesWithAnchor: jest.fn(),
  queryElectrocardiogramSamples: jest.fn(),
  queryElectrocardiogramSamplesWithAnchor: jest.fn(),
  queryStateOfMindSamplesWithAnchor: jest.fn(),
  workoutSessionMirroringStartHandler: jest.fn(),
}

// Installs Nitro as a side effect
await mock.module('react-native-nitro-modules', () => ({}))

// The generated classes need Nitro (and codegen), so the specs are mocked. All
// module classes share `mockModule` as their prototype, because that is where
// Nitro has the members too. In a test, `CoreModule.prototype` is what crosses
// to native.
const createHybridClassMock = () => {
  function HybridClassMock() {}
  HybridClassMock.prototype = mockModule
  return HybridClassMock
}

for (const name of [
  'CategoryTypeModule',
  'CharacteristicTypeModule',
  'CoreModule',
  'CorrelationTypeModule',
  'ElectrocardiogramModule',
  'HeartbeatSeriesModule',
  'MedicationModule',
  'QuantityTypeModule',
  'StateOfMindModule',
  'WorkoutsModule',
]) {
  await mock.module(`./specs/${name}.nitro`, () => ({
    [name]: createHybridClassMock(),
  }))
}

// Properties are getters on a frozen prototype that read native state from the
// instance, like in Nitro. A test creates one with `Object.create(prototype)`
// and a `state`.
type MockWorkout = { state: Record<string, unknown> }

const workoutProxyPrototype = Object.create(Object.prototype)
for (const name of [
  'uuid',
  'startDate',
  'endDate',
  'metadata',
  'events',
  'activities',
  'duration',
]) {
  Object.defineProperty(workoutProxyPrototype, name, {
    get(this: MockWorkout) {
      return this.state[name]
    },
  })
}
for (const name of [
  'toJSON',
  'saveWorkoutRoute',
  'getWorkoutRoutes',
  'getWorkoutPlan',
  'getStatistic',
  'getAllStatistics',
]) {
  Object.defineProperty(workoutProxyPrototype, name, {
    value(this: MockWorkout, ...args: unknown[]) {
      return (this.state[name] as (...args: unknown[]) => unknown)(...args)
    },
  })
}
Object.freeze(workoutProxyPrototype)

await mock.module('./specs/WorkoutProxy.nitro', () => {
  function WorkoutProxy() {
    throw new Error('HybridClass "WorkoutProxy" has no public constructor.')
  }
  WorkoutProxy.prototype = workoutProxyPrototype
  return { WorkoutProxy }
})

await mock.module('react-native', () => ({
  Platform: {
    OS: 'ios',
  },
}))
