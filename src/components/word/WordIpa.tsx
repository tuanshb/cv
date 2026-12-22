import { Mic } from 'lucide-react'
import { useState, type ReactNode } from 'react'

/** Phiên âm của từ, kèm nút mở phần luyện phát âm ngay bên dưới. */
export function WordIpa({ ipa, practice }: { ipa: string; practice: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span lang="en-fonipa" className="text-lg font-medium text-ipa">
          /{ipa}/
        </span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold text-heading ${
            open ? 'border-navy bg-tint' : 'border-line bg-surface'
          }`}
        >
          <Mic className="size-4" aria-hidden="true" />
          Luyện phát âm
        </button>
      </div>
      {open && practice}
    </>
  )
}
