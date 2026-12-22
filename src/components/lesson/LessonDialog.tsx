import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { Visit } from '../../hooks/useLessonStack'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { LessonPage } from './LessonPage'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  visits: Visit[]
  stars: ReadonlySet<number>
  onToggleStar: (id: number) => void
  onPush: (id: number, ids: number[]) => void
  onMove: (id: number) => void
  onBack: () => void
  onClose: () => void
}

export function LessonDialog(props: Props) {
  const { collectionId, meta, entries, visits, stars } = props
  const { onToggleStar, onPush, onMove, onBack, onClose } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const byId = useMemo(() => {
    const map = new Map(entries.map((e) => [e.id, e]))
    for (const e of entries) for (const a of e.alias_ids) map.set(a, e)
    return map
  }, [entries])
  const top = visits.at(-1)

  // showModal tự giữ tiêu điểm trong hộp thoại và trả về thẻ đã bấm khi đóng.
  // Phải là layout effect: close() cần chạy trước khi hộp thoại bị gỡ khỏi trang.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = ''
      el?.close()
    }
  }, [])

  const step = useCallback(
    (delta: 1 | -1) => {
      if (!top) return
      const id = top.ids[top.ids.indexOf(top.id) + delta]
      if (id !== undefined) onMove(id)
    },
    [top, onMove],
  )

  const follow = useCallback(
    (id: number) => {
      const target = byId.get(id)
      if (!target || !top) return
      // Cụm nằm ngoài danh sách đang lọc thì chuyển trước/sau theo toàn bộ danh mục.
      onPush(target.id, top.ids.includes(target.id) ? top.ids : entries.map((e) => e.id))
    },
    [byId, entries, onPush, top],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [step])

  return (
    <dialog
      ref={dialog}
      aria-label="Bài học"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface text-ink backdrop:bg-navy/45 md:m-auto md:h-[min(92dvh,60rem)] md:max-w-2xl md:rounded-2xl md:shadow-2xl"
    >
      {visits.map((v, i) => {
        const entry = byId.get(v.id)
        const previous = visits[i - 1]
        if (!entry) return null
        return (
          <LessonPage
            key={`${v.key}:${v.id}`}
            collectionId={collectionId}
            meta={meta}
            entry={entry}
            from={previous ? (byId.get(previous.id)?.phrase ?? null) : null}
            active={i === visits.length - 1}
            position={v.ids.indexOf(v.id)}
            total={v.ids.length}
            starred={stars.has(v.id)}
            onToggleStar={() => onToggleStar(v.id)}
            onStep={step}
            onFollow={follow}
            onBack={onBack}
            onClose={onClose}
          />
        )
      })}
    </dialog>
  )
}
