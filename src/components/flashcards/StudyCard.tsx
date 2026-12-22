import { useMemo, useRef, type PointerEvent } from 'react'
import { useLesson } from '../../hooks/useLesson'
import { ownForms } from '../../lib/segments'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { SpeakButton } from '../IconButtons'
import { LessonContext } from '../lesson/context'
import { LessonBody, MeaningRow } from '../lesson/LessonBody'
import { LessonIdContext } from '../LessonIdContext'
import { LevelBadge } from '../LevelBadge'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entry: PhraseEntry
  flipped: boolean
  onFlip: () => void
  onRate: (ok: boolean) => void
}

const SWIPE = 90

export function StudyCard({ collectionId, meta, entry, flipped, onFlip, onRate }: Props) {
  const { state } = useLesson(collectionId, meta, entry.id)
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; pointer: number } | null>(null)
  const lesson = state.kind === 'ready' ? state.lesson : null
  const levelLabel = meta.levels.find((l) => l.id === entry.level)?.label ?? entry.level

  // Mặt sau không mở bài khác, để không rời lượt học giữa chừng.
  const context = useMemo(
    () => ({
      links: [],
      own: lesson ? ownForms(lesson.phrase, lesson.forms.variants) : [],
      onFollow: () => undefined,
    }),
    [lesson],
  )

  const shift = (dx: number) => {
    if (box.current) box.current.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 40}deg)` : ''
  }
  // Vuốt chỉ dành cho cảm ứng; chuột vẫn bôi đen chữ được.
  const down = (e: PointerEvent) => {
    if (flipped && e.pointerType === 'touch') drag.current = { x: e.clientX, pointer: e.pointerId }
  }
  const move = (e: PointerEvent) => {
    if (drag.current?.pointer === e.pointerId) shift(e.clientX - drag.current.x)
  }
  const up = (e: PointerEvent) => {
    if (drag.current?.pointer !== e.pointerId) return
    const dx = e.clientX - drag.current.x
    drag.current = null
    shift(0)
    if (Math.abs(dx) >= SWIPE) onRate(dx > 0)
  }
  const cancel = () => {
    drag.current = null
    shift(0)
  }

  return (
    <LessonIdContext value={entry.id}>
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-lg shadow-black/5"
      >
        {flipped ? (
          // touch-action phải đặt ngay trên vùng cuộn thì vuốt ngang mới tới được thẻ.
          <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-4 pt-4 pb-8 sm:px-7">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <LevelBadge level={entry.level} label={levelLabel} full />
                <h3 lang="en" className="mt-1 text-2xl font-extrabold break-words text-heading">
                  {entry.phrase}
                </h3>
              </div>
              <SpeakButton text={entry.phrase} className="border border-line" />
            </div>
            {lesson ? (
              <LessonContext value={context}>
                <LessonBody lesson={lesson} />
              </LessonContext>
            ) : (
              <>
                <ol className="mt-4">
                  {entry.meanings.map((m, i) => (
                    <MeaningRow key={m} no={i + 1}>
                      <strong>{m}</strong>
                    </MeaningRow>
                  ))}
                </ol>
                {state.kind === 'error' && (
                  <p className="mt-4 text-sm text-muted">
                    Không tải được bài học đầy đủ, nên chỉ hiện nghĩa ngắn.
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="relative grid min-h-0 flex-1 place-items-center overflow-y-auto p-6 text-center">
            <div>
              <LevelBadge level={entry.level} label={levelLabel} full />
              <h3
                lang="en"
                className="mt-3 text-[2.1rem] leading-tight font-extrabold break-words text-heading"
              >
                {/* Vùng bấm phủ cả mặt thẻ; nút loa nằm trên lớp này. */}
                <button type="button" data-flip onClick={onFlip} className="after:absolute after:inset-0">
                  {entry.phrase}
                </button>
              </h3>
              <SpeakButton text={entry.phrase} className="relative z-10 mx-auto mt-4 border border-line" />
              <p className="mt-4 text-sm text-muted">Bấm vào thẻ để xem giải thích</p>
            </div>
          </div>
        )}
      </div>
    </LessonIdContext>
  )
}
