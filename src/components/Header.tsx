import { Layers, Moon, Settings, Sun } from 'lucide-react'
import { themeStore, useIsDark } from '../lib/theme'
import type { CollectionInfo } from '../lib/types'
import { CollectionMenu } from './CollectionMenu'

interface Props {
  collections: CollectionInfo[]
  current: CollectionInfo | null
  onSelect: (id: string) => void
  showIpa: boolean
  onToggleIpa: () => void
  onFlashcards: () => void
  onSettings: () => void
}

const pill =
  'flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-line bg-surface text-sm font-semibold text-ink md:px-3.5'

export function Header(props: Props) {
  const { collections, current, onSelect, showIpa, onToggleIpa, onFlashcards, onSettings } = props
  const dark = useIsDark()
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-1.5">
        <CollectionMenu collections={collections} current={current} onSelect={onSelect} />
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            aria-pressed={showIpa}
            onClick={onToggleIpa}
            title="Bật/tắt phiên âm IPA"
            className={`h-10 min-w-10 rounded-full border px-2 text-sm font-semibold md:px-4 ${
              showIpa ? 'border-(--ipa-on) bg-(--ipa-on) text-white' : 'border-line bg-surface text-ink'
            }`}
          >
            IPA
          </button>
          <button
            type="button"
            aria-label="Flashcard"
            title="Flashcard"
            disabled={!current}
            onClick={onFlashcards}
            className={pill}
          >
            <Layers className="size-5" aria-hidden="true" />
            <span className="hidden md:inline">Flashcard</span>
          </button>
          <button type="button" aria-label="Cài đặt" title="Cài đặt" onClick={onSettings} className={pill}>
            <Settings className="size-5" aria-hidden="true" />
            <span className="hidden md:inline">Cài đặt</span>
          </button>
          {/* Trên điện thoại đổi màu nền trong Cài đặt, để logo còn đủ chỗ. */}
          <button
            type="button"
            aria-label={dark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            onClick={() => themeStore.set(dark ? 'light' : 'dark')}
            className={`${pill} max-sm:hidden md:px-0`}
          >
            {dark ? (
              <Sun className="size-5" aria-hidden="true" />
            ) : (
              <Moon className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
