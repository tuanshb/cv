import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { TONES, type Tone } from './Section'

export interface Tab {
  label: string
  tone: Tone
  /** Màu khi đang chọn; bỏ trống thì mọi tab dùng chung nền xanh đậm. */
  active?: string
  content: ReactNode
}

interface Props {
  label: string
  tabs: Tab[]
  /** Truyền cả hai khi nhiều hàng tab dùng chung một lựa chọn. */
  current?: number
  onSelect?: (index: number) => void
}

/** Hàng tab bám đầu vùng cuộn. Tab không chọn chỉ ẩn đi, nên chữ đang nhập và kết quả chấm còn nguyên. */
export function Tabs({ label, tabs, current: controlled, onSelect }: Props) {
  const [own, setOwn] = useState(0)
  const current = controlled ?? own
  const id = useId()
  const start = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)

  const select = (index: number) => {
    if (onSelect) onSelect(index)
    else setOwn(index)
    // Đang đọc giữa một tab dài thì đưa tab mới về đầu; chưa cuộn tới hàng tab thì giữ nguyên.
    // Không dùng scrollIntoView vì nó cuộn cả khung bên ngoài.
    const scroller = list.current?.closest('.overflow-y-auto')
    if (!start.current || !scroller) return
    const passed = scroller.getBoundingClientRect().top - start.current.getBoundingClientRect().bottom
    if (passed > 0) scroller.scrollTop -= passed
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (step === undefined || e.altKey || e.ctrlKey || e.metaKey) return
    // Phím mũi tên ở nơi khác trong bài học dùng để chuyển cụm.
    e.stopPropagation()
    const next = (current + step + tabs.length) % tabs.length
    select(next)
    list.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
  }

  return (
    <>
      <div ref={start} className="mt-3" />
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        // Vùng cuộn có đệm trên 1rem, nên phải lùi lên cho sát mép.
        className="sticky -top-4 z-10 -mx-4 flex flex-wrap gap-1 bg-surface px-4 py-2 sm:-mx-7 sm:gap-2 sm:px-7"
      >
        {tabs.map((t, i) => (
          <button
            key={t.label}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === current}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === current ? 0 : -1}
            onClick={() => select(i)}
            className={`h-10 grow rounded-full px-1.5 text-[13px] font-semibold whitespace-nowrap sm:text-sm ${
              i === current ? (t.active ?? 'bg-navy text-white') : TONES[t.tone]
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.label}
          role="tabpanel"
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          hidden={i !== current}
        >
          {t.content}
        </div>
      ))}
    </>
  )
}
