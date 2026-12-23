import { type HybridObject, iOS } from 'nitro-core'
import type {
  ECGQueryOptionsWithAnchor,
  ECGQueryOptionsWithSortOrder,
  ElectrocardiogramSample,
  ElectrocardiogramSamplesWithAnchorResponse,
} from '../wire/types'

export * from '#nitro/ElectrocardiogramModule'

@iOS({
  language: 'swift',
  implementation: { className: 'ElectrocardiogramModule' },
})
export declare class ElectrocardiogramModule extends HybridObject {
  constructor()

  queryElectrocardiogramSamples(
    options: ECGQueryOptionsWithSortOrder,
  ): Promise<readonly ElectrocardiogramSample[]>

  queryElectrocardiogramSamplesWithAnchor(
    options: ECGQueryOptionsWithAnchor,
  ): Promise<ElectrocardiogramSamplesWithAnchorResponse>
}
