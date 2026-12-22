import { useCallback, useState } from 'react'
import { readSetting, writeSetting } from '../lib/settings'

export function useSetting<T>(key: string, fallback: T, isValid: (v: unknown) => v is T) {
  const [value, setValue] = useState(() => readSetting(key, fallback, isValid))
  const set = useCallback(
    (next: T) => {
      setValue(next)
      writeSetting(key, next)
    },
    [key],
  )
  return [value, set] as const
}
