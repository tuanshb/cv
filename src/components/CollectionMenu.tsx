import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { unitOf } from '../hooks/useCollectionKind'
import { formatNumber } from '../lib/text'
import type { CollectionInfo } from '../lib/types'
import { Flag } from './Flag'

interface Props {
  collections: CollectionInfo[]
  current: CollectionInfo | null
  onSelect: (id: string) => void
}

/** Từ cuối của tên bộ tô đỏ, theo kiểu chữ của logo. */
function Wordmark({ name }: { name: string }) {
  const cut = name.lastIndexOf(' ') + 1
  return (
    <span className="min-w-0 text-left text-sm leading-tight font-extrabold tracking-tight text-heading sm:truncate sm:text-xl">
      {name.slice(0, cut)}
      {/* Điện thoại xếp tên dài thành hai dòng để đủ chỗ cho các nút. */}
      <span className={`text-brand-red ${name.length > 8 ? 'max-sm:block' : ''}`}>{name.slice(cut)}</span>
    </span>
  )
}

export function CollectionMenu({ collections, current, onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className="relative min-w-0">
      <h1>
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-label={`${current?.name ?? 'Everyday American'}, chọn phần học`}
          onClick={() => setOpen(!open)}
          className="flex h-11 max-w-full items-center gap-1 rounded-lg sm:gap-2"
        >
          <span className="max-sm:hidden">
            <Flag />
          </span>
          <Wordmark name={current?.name ?? 'Everyday American'} />
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden="true" />
        </button>
      </h1>
      {open && (
        <ul className="absolute top-12 left-0 z-30 w-72 rounded-xl border border-line bg-surface p-1.5 shadow-xl shadow-navy/15">
          {collections.map((c) => {
            const active = c.id === current?.id
            const ready = c.status === 'ready'
            return (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={!ready}
                  aria-current={active}
                  onClick={() => {
                    onSelect(c.id)
                    setOpen(false)
                  }}
                  className={`flex w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left ${active ? 'bg-tint' : ''}`}
                >
                  <Check
                    className={`mt-0.5 size-4 shrink-0 text-heading ${active ? '' : 'invisible'}`}
                    aria-hidden="true"
                  />
                  <span>
                    <span className={`block font-bold ${ready ? 'text-heading' : 'text-muted'}`}>
                      {c.name}
                    </span>
                    <span className="block text-sm text-muted">
                      {c.description} · {ready ? `${formatNumber(c.total ?? 0)} ${unitOf(c)}` : 'sắp có'}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
