import { type HybridObject, iOS } from 'nitro-core'
import type {
  BiologicalSex,
  BloodType,
  FitzpatrickSkinType,
  WheelchairUse,
} from '../types/Characteristics'

export * from '#nitro/CharacteristicTypeModule'

@iOS({
  language: 'swift',
  implementation: { className: 'CharacteristicTypeModule' },
})
export declare class CharacteristicTypeModule extends HybridObject {
  constructor()

  getBloodType(): BloodType
  getDateOfBirth(): number | undefined
  getBiologicalSex(): BiologicalSex
  getFitzpatrickSkinType(): FitzpatrickSkinType
  getWheelchairUse(): WheelchairUse

  getBloodTypeAsync(): Promise<BloodType>
  getDateOfBirthAsync(): Promise<number | undefined>
  getBiologicalSexAsync(): Promise<BiologicalSex>
  getFitzpatrickSkinTypeAsync(): Promise<FitzpatrickSkinType>
  getWheelchairUseAsync(): Promise<WheelchairUse>
}
