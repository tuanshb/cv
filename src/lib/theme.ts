import { settingStore, useStore } from './store'
import { useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'

export const themeStore = settingStore<Theme>(
  'theme',
  'system',
  (v): v is Theme => v === 'system' || v === 'light' || v === 'dark',
)

const system = matchMedia('(prefers-color-scheme: dark)')
const isDark = () => (themeStore.get() === 'system' ? system.matches : themeStore.get() === 'dark')

function apply() {
  const dark = isDark()
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12263f' : '#ffffff')
}

export function startTheme(): void {
  apply()
  themeStore.subscribe(apply)
  system.addEventListener('change', apply)
}

function subscribe(listener: () => void) {
  const off = themeStore.subscribe(listener)
  system.addEventListener('change', listener)
  return () => {
    off()
    system.removeEventListener('change', listener)
  }
}

export const useIsDark = () => useSyncExternalStore(subscribe, isDark)
export const useTheme = () => useStore(themeStore)
