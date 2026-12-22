import { useSyncExternalStore } from 'react'
import { readSetting, writeSetting } from './settings'

export interface Store<T> {
  get: () => T
  set: (value: T) => void
  subscribe: (listener: () => void) => () => void
}

/** Cài đặt dùng chung toàn ứng dụng, đọc được cả ngoài React. */
export function settingStore<T>(key: string, fallback: T, isValid: (v: unknown) => v is T): Store<T> {
  let value = readSetting(key, fallback, isValid)
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next) => {
      value = next
      writeSetting(key, next)
      listeners.forEach((l) => l())
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get)
}
