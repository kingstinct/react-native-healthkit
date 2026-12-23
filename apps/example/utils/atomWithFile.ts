import { File, Paths } from 'expo-file-system'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'

const fileFor = (key: string) => new File(Paths.document, `${key}.json`)

const storage = {
  getItem: (key: string): string | null => {
    const file = fileFor(key)
    return file.exists ? file.textSync() : null
  },
  setItem: (key: string, value: string): void => {
    fileFor(key).writeSync(value)
  },
  removeItem: (key: string): void => {
    const file = fileFor(key)
    if (file.exists) {
      file.delete()
    }
  },
}

/** An atom persisted synchronously, so events from a background launch are kept. */
export const atomWithFile = <T>(key: string, initialValue: T) =>
  atomWithStorage<T>(
    key,
    initialValue,
    createJSONStorage<T>(() => storage),
    { getOnInit: true },
  )
