import { type HybridObject, iOS } from 'nitro-core'
import type { UserAnnotatedMedication } from '../types/Medication'
import type {
  MedicationDoseEvent,
  MedicationDoseEventsWithAnchorResponse,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from '../wire/types'

export * from '#nitro/MedicationModule'

@iOS({ language: 'swift', implementation: { className: 'MedicationModule' } })
export declare class MedicationModule extends HybridObject {
  constructor()

  queryMedications(): Promise<readonly UserAnnotatedMedication[]>

  /**
   * @deprecated Use requestPerObjectReadAuthorization instead.
   */
  requestMedicationsAuthorization(): Promise<boolean>

  queryMedicationEvents(
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly MedicationDoseEvent[]>

  queryMedicationEventsWithAnchor(
    options: QueryOptionsWithAnchor,
  ): Promise<MedicationDoseEventsWithAnchorResponse>
}
