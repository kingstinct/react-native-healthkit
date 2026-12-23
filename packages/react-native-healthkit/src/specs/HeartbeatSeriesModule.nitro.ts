import { type HybridObject, iOS } from 'nitro-core'
import type {
  HeartbeatSeriesSample,
  HeartbeatSeriesSamplesWithAnchorResponse,
  QueryOptionsWithAnchor,
  QueryOptionsWithSortOrder,
} from '../wire/types'

export * from '#nitro/HeartbeatSeriesModule'

@iOS({
  language: 'swift',
  implementation: { className: 'HeartbeatSeriesModule' },
})
export declare class HeartbeatSeriesModule extends HybridObject {
  constructor()

  queryHeartbeatSeriesSamples(
    options: QueryOptionsWithSortOrder,
  ): Promise<readonly HeartbeatSeriesSample[]>

  queryHeartbeatSeriesSamplesWithAnchor(
    options: QueryOptionsWithAnchor,
  ): Promise<HeartbeatSeriesSamplesWithAnchorResponse>
}
