import { Search, X } from 'lucide-react'
import { useRef } from 'react'
import { useCollectionKind } from '../hooks/useCollectionKind'

interface Props {
  value: string
  onChange: (value: string) => void
}

export function SearchBox({ value, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const { words, grammar } = useCollectionKind()
  const label = grammar ? 'Tìm chủ điểm' : words ? 'Tìm từ hoặc nghĩa' : 'Tìm cụm từ hoặc nghĩa'
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      {/* Chữ 16px: nhỏ hơn thì Safari trên iPhone tự phóng to trang khi chạm vào ô. */}
      <input
        ref={input}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        placeholder={`${label}…`}
        aria-label={label}
        className="h-12 w-full rounded-full border border-line bg-surface pr-12 pl-12 text-base placeholder:text-muted"
      />
      {value && (
        <button
          type="button"
          aria-label="Xoá từ khoá"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
          className="absolute top-1 right-1 grid size-10 place-items-center rounded-full text-muted"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
