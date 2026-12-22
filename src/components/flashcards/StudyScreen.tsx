import { ArrowLeft, Check, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { rate, startRound, type Face } from '../../lib/flashcards'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { StudyCard } from './StudyCard'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  ids: number[]
  deckLabel: string
  face: Face
  /** Số ngày tới lần ôn sau nếu nhớ được; null khi bộ không ôn giãn cách. */
  nextDays: (id: number) => number | null
  onRecord: (id: number, ok: boolean) => void
  onUndo: () => void
  onBack: () => void
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex-1 rounded-xl bg-tint px-3 py-2 text-center">
      <p className="text-xl font-extrabold text-heading tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  )
}

const ghost =
  'inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-link disabled:opacity-40'

export function StudyScreen(props: Props) {
  const { collectionId, meta, entries, ids, deckLabel, face, nextDays, onRecord, onUndo, onBack } = props
  const [round, setRound] = useState(() => startRound(ids))
  const [flipped, setFlipped] = useState(false)
  // Tăng mỗi lần đổi thẻ, để cùng một cụm gặp lại vẫn là thẻ mới từ đầu.
  const [turn, setTurn] = useState(0)
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries])
  const id = round.queue[0]
  const entry = id === undefined ? undefined : byId.get(id)
  const days = id === undefined ? null : nextDays(id)

  const next = () => {
    setFlipped(false)
    setTurn((n) => n + 1)
  }
  const grade = useCallback(
    (ok: boolean) => {
      if (!flipped || id === undefined) return
      onRecord(id, ok)
      setRound(rate(round, ok))
      next()
    },
    [flipped, id, onRecord, round],
  )
  const undo = useCallback(() => {
    if (!round.previous) return
    onUndo()
    setRound(round.previous)
    next()
  }, [onUndo, round])
  const flip = useCallback(() => setFlipped((f) => !f), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
      if (e.key === ' ') {
        // Nút đang được chọn bằng bàn phím vẫn nhận Space như bình thường.
        const button = (e.target as Element).closest('button')
        if (button?.matches(':focus-visible') && !button.hasAttribute('data-flip')) return
        e.preventDefault()
        if (entry) flip()
      } else if (e.key === '1') grade(false)
      else if (e.key === '2') grade(true)
      else if (e.key.toLowerCase() === 'z') undo()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [entry, flip, grade, undo])

  return (
    <div className="flex h-full flex-col bg-page pt-[env(safe-area-inset-top)]">
      <div className="flex shrink-0 items-center justify-between px-1.5 py-1">
        <button type="button" onClick={onBack} className={ghost}>
          <ArrowLeft className="size-5" aria-hidden="true" />
          Chọn bộ
        </button>
        {entry && (
          <p role="status" className="text-sm font-semibold tabular-nums">
            {round.remembered + 1} / {round.total}
          </p>
        )}
        <button type="button" disabled={!round.previous} onClick={undo} className={ghost}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Hoàn tác
        </button>
      </div>
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-3 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:flex-row md:gap-5 md:px-5 md:pb-6">
        {/* Màn kết thúc đã có đủ thống kê, nên không lặp lại ở đây. */}
        <aside className={`shrink-0 md:w-56 md:pt-2 ${entry ? '' : 'hidden'}`}>
          <p className="truncate px-1 text-sm text-muted md:whitespace-normal">{deckLabel}</p>
          <div className="mt-2 flex gap-2">
            <Stat value={round.remembered} label="Nhớ được" />
            <Stat value={round.misses} label="Lần chưa nhớ" />
          </div>
          <p className="mt-4 hidden text-sm leading-7 text-muted md:block">
            Space: lật thẻ
            <br />
            1: chưa nhớ · 2: đã nhớ
            <br />
            Z: hoàn tác · Esc: chọn bộ
          </p>
        </aside>
        {entry ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <StudyCard
              key={turn}
              collectionId={collectionId}
              meta={meta}
              entry={entry}
              face={face}
              flipped={flipped}
              onFlip={flip}
              onRate={grade}
            />
            {flipped ? (
              <div className="grid shrink-0 grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => grade(false)}
                  className="rounded-2xl bg-orange-soft px-2 py-2.5 text-orange-deep"
                >
                  <span className="flex items-center justify-center gap-1.5 font-bold">
                    <X className="size-5" aria-hidden="true" />
                    Chưa nhớ
                  </span>
                  <span className="text-xs">Gặp lại sau 5 thẻ</span>
                </button>
                <button
                  type="button"
                  onClick={() => grade(true)}
                  className="rounded-2xl bg-green-soft px-2 py-2.5 text-green-deep"
                >
                  <span className="flex items-center justify-center gap-1.5 font-bold">
                    <Check className="size-5" aria-hidden="true" />
                    Đã nhớ
                  </span>
                  <span className="text-xs">{days === null ? 'Không hỏi lại' : `Gặp lại sau ${days} ngày`}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-flip
                onClick={flip}
                className="h-14 shrink-0 rounded-2xl bg-navy font-bold text-white"
              >
                Lật thẻ
              </button>
            )}
          </div>
        ) : (
          <div className="grid flex-1 place-items-center">
            <div className="w-full max-w-sm text-center">
              <h2 className="text-2xl font-extrabold text-heading">Xong lượt này</h2>
              <div className="mt-5 flex gap-2">
                <Stat value={round.total} label="Thẻ đã học" />
                <Stat value={round.remembered} label="Nhớ được" />
                <Stat value={round.misses} label="Lần chưa nhớ" />
              </div>
              <button
                type="button"
                onClick={onBack}
                className="mt-6 h-12 w-full rounded-full bg-navy font-bold text-white"
              >
                Về chọn bộ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
