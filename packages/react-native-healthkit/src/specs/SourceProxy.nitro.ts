import type { Source } from '@react-native-healthkit/core'
import { type HybridObject, iOS } from 'nitro-core'

export * from '#nitro/SourceProxy'

export type { Source }

/**
 * @see {@link https://developer.apple.com/documentation/healthkit/hkobject/1615781-source Apple Docs }
 */
@iOS({ language: 'swift', implementation: { className: 'SourceProxy' } })
export declare class SourceProxy extends HybridObject implements Source {
  readonly name: string
  readonly bundleIdentifier: string

  toJSON(key?: string): Source
}
