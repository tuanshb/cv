import type { CollectionInfo } from '../lib/types'
import { CollectionMenu } from './CollectionMenu'

interface Props {
  collections: CollectionInfo[]
  current: CollectionInfo | null
  onSelect: (id: string) => void
  showIpa: boolean
  onToggleIpa: () => void
}

export function Header({ collections, current, onSelect, showIpa, onToggleIpa }: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5">
        <CollectionMenu collections={collections} current={current} onSelect={onSelect} />
        <button
          type="button"
          aria-pressed={showIpa}
          onClick={onToggleIpa}
          title="Bật/tắt phiên âm IPA"
          className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${
            showIpa ? 'border-ipa bg-ipa text-white' : 'border-line bg-surface text-ink'
          }`}
        >
          IPA
        </button>
      </div>
    </header>
  )
}
