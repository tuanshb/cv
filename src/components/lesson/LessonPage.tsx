import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useCollectionKind } from '../../hooks/useCollectionKind'
import { useLesson } from '../../hooks/useLesson'
import { warmUp } from '../../lib/speech'
import { recordVisit } from '../../lib/study'
import { formatNumber } from '../../lib/text'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { posLabel } from '../../lib/words'
import { SpeakButton, StarButton } from '../IconButtons'
import { LessonRefContext } from '../LessonRefContext'
import { LevelBadge } from '../LevelBadge'
import { PhraseTitle } from '../PhraseTitle'
import { WordIpa } from '../word/WordIpa'
import { MeaningRow } from './LessonBody'
import { LessonContent, type AnyLesson } from './LessonContent'
import { Pronunciation } from './Pronunciation'

export interface LessonPageProps {
  collectionId: string
  meta: CollectionMeta
  entry: PhraseEntry
  /** Tên bài sẽ quay lại, khi bài này mở từ một liên kết. */
  from: string | null
  active: boolean
  position: number
  total: number
  starred: boolean
  onToggleStar: () => void
  onStep: (step: 1 | -1) => void
  onFollow: (id: number) => void
  /** Mở bài từ vựng của bộ từ đơn, từ câu ví dụ ngữ pháp. */
  onWord?: (id: number) => void
  titleOf: (id: number) => string
  onBack: () => void
  onClose: () => void
}

const round = 'grid size-11 shrink-0 place-items-center rounded-full text-heading'
const step =
  'inline-flex h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold text-heading disabled:opacity-40'

export function LessonPage(props: LessonPageProps) {
  const { collectionId, meta, entry, from, active, position, total, starred } = props
  const { onToggleStar, onStep, onFollow, onWord, titleOf, onBack, onClose } = props
  const { state, retry } = useLesson<AnyLesson>(collectionId, meta, entry.id)
  const { grammar, unit, Unit } = useCollectionKind()
  const title = useRef<HTMLHeadingElement>(null)

  // Đưa con trỏ đọc vào tên bài mới; không cuộn vì trang mới luôn bắt đầu ở đầu.
  useEffect(() => title.current?.focus({ preventScroll: true }), [])

  useEffect(() => {
    recordVisit(collectionId, entry.id)
    // Tải trước giọng đọc để bấm loa là nghe được ngay.
    warmUp({ collection: collectionId, id: entry.id })
  }, [collectionId, entry.id])

  const { ipa, en } = entry
  const pronunciation = (
    <Pronunciation
      collectionId={collectionId}
      phraseId={entry.id}
      phrase={entry.phrase}
      ipa={ipa === undefined ? entry.ipaTokens : [{ word: entry.phrase, ipa }]}
    />
  )
  const pos = state.kind === 'ready' && 'senses' in state.lesson ? posLabel(state.lesson.senses) : ''
  const levelLabel = meta.levels.find((l) => l.id === entry.level)?.label ?? entry.level

  return (
    <LessonRefContext value={{ collection: collectionId, id: entry.id }}>
      {/* Bài ở tầng dưới chỉ ẩn đi chứ không gỡ, nên vị trí cuộn và chữ đang nhập còn nguyên. */}
      <article
        inert={!active}
        aria-label={entry.phrase}
        className={`absolute inset-0 flex flex-col bg-surface ${active ? '' : 'invisible'}`}
      >
        <div className="flex shrink-0 items-center gap-1 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={onBack}
            className="flex h-13 min-w-0 flex-1 items-center gap-2 px-2 text-left text-sm font-semibold text-link"
          >
            <ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
            <span className="truncate">{from ? `Quay lại ${from}` : 'Danh sách'}</span>
          </button>
          <StarButton phrase={entry.phrase} starred={starred} onToggle={onToggleStar} />
          <button type="button" aria-label="Đóng bài học" onClick={onClose} className={round}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-10 sm:px-7">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-tint px-1.5 text-xs leading-5 text-muted tabular-nums">
              {entry.id}
            </span>
            <LevelBadge level={entry.level} label={levelLabel} full />
          </div>
          <div className="mt-1.5 flex items-start justify-between gap-2">
            <h2
              ref={title}
              tabIndex={-1}
              lang={en ? undefined : 'en'}
              className="min-w-0 text-[1.7rem] leading-tight font-extrabold break-words text-heading outline-none"
            >
              <PhraseTitle phrase={entry.phrase} ipa={entry.ipaTokens} />
              {pos && <span className="ml-2 text-lg font-semibold whitespace-nowrap text-muted">{pos}</span>}
            </h2>
            <SpeakButton text={en ?? entry.phrase} className="border border-line" />
          </div>
          {en && (
            <p lang="en" className="text-muted">
              {en}
            </p>
          )}
          {ipa !== undefined && <WordIpa ipa={ipa} practice={pronunciation} />}

          {state.kind === 'ready' && (
            <LessonContent
              collectionId={collectionId}
              lesson={state.lesson}
              onFollow={onFollow}
              onWord={onWord}
              titleOf={titleOf}
              topic={en}
              practice={{ pronunciation }}
            />
          )}
          {state.kind === 'loading' && (
            <p role="status" className="py-12 text-center text-muted">
              Đang tải bài học…
            </p>
          )}
          {state.kind === 'missing' && (
            <>
              <ol className="mt-4">
                {entry.meanings.map((m, i) => (
                  <MeaningRow key={m} no={i + 1}>
                    <strong>{m}</strong>
                  </MeaningRow>
                ))}
              </ol>
              <p className="mt-4 text-[15px] text-muted">
                {grammar
                  ? 'Chủ điểm này chưa có bài học.'
                  : `${Unit} này chưa có bài học đầy đủ. Hiện có nghĩa ngắn và phát âm.`}
              </p>
              {ipa === undefined && !grammar && pronunciation}
            </>
          )}
          {state.kind === 'error' && (
            <div className="py-12 text-center">
              <p className="text-muted">Không tải được bài học. Hãy kiểm tra kết nối mạng.</p>
              <button
                type="button"
                onClick={retry}
                className="mt-4 h-11 rounded-full bg-navy px-6 font-semibold text-white"
              >
                Thử lại
              </button>
            </div>
          )}
        </div>

        <nav
          aria-label={`Chuyển ${unit}`}
          className="flex shrink-0 items-center justify-between border-t border-line px-1.5 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
        >
          <button type="button" disabled={position <= 0} onClick={() => onStep(-1)} className={step}>
            <ChevronLeft className="size-4" aria-hidden="true" />
            {Unit} trước
          </button>
          <span className="text-sm text-muted tabular-nums">
            {formatNumber(position + 1)} / {formatNumber(total)}
          </span>
          <button type="button" disabled={position >= total - 1} onClick={() => onStep(1)} className={step}>
            {Unit} sau
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </nav>
      </article>
    </LessonRefContext>
  )
}
