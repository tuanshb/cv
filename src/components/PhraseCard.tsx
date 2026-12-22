import { memo, useState } from 'react'
import { useCollectionKind } from '../hooks/useCollectionKind'
import { hasLesson } from '../lib/filter'
import type { PhraseEntry } from '../lib/types'
import { SpeakButton, StarButton } from './IconButtons'
import { LessonRefContext } from './LessonRefContext'
import { LevelBadge } from './LevelBadge'
import { PhraseTitle } from './PhraseTitle'

interface Props {
  entry: PhraseEntry
  levelLabel: string
  starred: boolean
  showIpa: boolean
  /** Che nghĩa để tự kiểm tra; chạm vào chỗ che để xem. */
  hideMeaning: boolean
  onToggleStar: (id: number) => void
  onOpen: (id: number) => void
}

export const PhraseCard = memo(function PhraseCard({
  entry,
  levelLabel,
  starred,
  showIpa,
  hideMeaning,
  onToggleStar,
  onOpen,
}: Props) {
  const { id, phrase, en, level, meanings, ipa, ipaTokens } = entry
  const { collection } = useCollectionKind()
  const [shown, setShown] = useState(false)
  return (
    <li className="relative flex gap-1 rounded-xl border border-l-[5px] border-line border-l-navy bg-surface py-3 pr-1.5 pl-3.5 shadow-sm shadow-navy/5 hover:border-link/40 hover:border-l-navy">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="rounded-md bg-tint px-1.5 text-xs leading-5 text-muted tabular-nums">{id}</span>
          <LevelBadge level={level} label={levelLabel} />
          {hasLesson(entry) && (
            <span className="rounded-md bg-tint px-1.5 text-xs leading-5 font-semibold text-link">
              Có bài học
            </span>
          )}
        </div>
        <h2 lang={en ? undefined : 'en'} className="mt-1 text-lg leading-snug font-bold break-words text-heading">
          {/* Vùng bấm của nút phủ cả thẻ; nút sao và loa nằm trên lớp này. */}
          <button
            type="button"
            onClick={() => onOpen(id)}
            className="text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-link"
          >
            <PhraseTitle phrase={phrase} ipa={showIpa ? ipaTokens : undefined} />
          </button>
        </h2>
        {showIpa && ipa !== undefined && (
          <p lang="en-fonipa" className="text-sm font-medium text-ipa">
            /{ipa}/
          </p>
        )}
        {en && (
          <p lang="en" className="text-[15px] text-muted">
            {en}
          </p>
        )}
        {hideMeaning && !shown ? (
          <button
            type="button"
            onClick={() => setShown(true)}
            className="relative z-10 mt-1 h-9 rounded-lg bg-tint px-3 text-sm font-semibold text-link"
          >
            Xem nghĩa
          </button>
        ) : meanings.length <= 1 ? (
          meanings[0] && <p className="mt-1 text-[15px] text-soft">{meanings[0]}</p>
        ) : (
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[15px] text-soft">
            {meanings.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
        )}
      </div>
      <div className="z-10 flex shrink-0 flex-col self-start">
        <StarButton phrase={phrase} starred={starred} onToggle={() => onToggleStar(id)} />
        <LessonRefContext value={collection && { collection: collection.id, id }}>
          <SpeakButton text={en ?? phrase} />
        </LessonRefContext>
      </div>
    </li>
  )
})
