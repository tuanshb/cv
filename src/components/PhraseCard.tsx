import { Star, Volume2 } from 'lucide-react'
import { memo } from 'react'
import { canSpeak, speak } from '../lib/speech'
import { speakable } from '../lib/text'
import type { PhraseEntry } from '../lib/types'

const LEVEL_STYLE: Record<string, string> = {
  A: 'bg-[#dff5ea] text-[#14714a]',
  B: 'bg-[#fdf0d5] text-[#8a5f0e]',
  C: 'bg-[#ece5fd] text-[#6237c4]',
}

interface Props {
  entry: PhraseEntry
  levelLabel: string
  starred: boolean
  showIpa: boolean
  onToggleStar: (id: number) => void
}

export const PhraseCard = memo(function PhraseCard({
  entry,
  levelLabel,
  starred,
  showIpa,
  onToggleStar,
}: Props) {
  const { id, phrase, level, meanings, ipaTokens } = entry
  return (
    <li className="flex gap-1 rounded-xl border border-l-[5px] border-line border-l-navy bg-surface py-3 pr-1.5 pl-3.5 shadow-sm shadow-navy/5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="rounded-md bg-tint px-1.5 text-xs leading-5 text-muted tabular-nums">
            {id}
          </span>
          <span
            title={levelLabel}
            className={`rounded-md px-1.5 text-xs leading-5 font-bold ${LEVEL_STYLE[level] ?? 'bg-tint text-soft'}`}
          >
            {level}
          </span>
        </div>
        <h2 lang="en" className="mt-1 text-lg leading-snug font-bold break-words text-navy">
          {showIpa && ipaTokens ? (
            <span className="flex flex-wrap gap-x-2">
              {ipaTokens.map((t, i) => (
                <span key={i} className="inline-flex flex-col">
                  {t.word}
                  <span lang="en-fonipa" className="text-sm leading-tight font-medium text-ipa">
                    {t.ipa}
                  </span>
                </span>
              ))}
            </span>
          ) : (
            phrase
          )}
        </h2>
        {meanings.length === 1 ? (
          <p className="mt-1 text-[15px] text-soft">{meanings[0]}</p>
        ) : (
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[15px] text-soft">
            {meanings.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
        )}
      </div>
      <div className="flex shrink-0 flex-col">
        <button
          type="button"
          aria-pressed={starred}
          aria-label={`Gắn sao ${phrase}`}
          onClick={() => onToggleStar(id)}
          className={`grid size-11 place-items-center rounded-full ${starred ? 'text-star' : 'text-muted'}`}
        >
          <Star className={`size-5 ${starred ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
        {canSpeak && (
          <button
            type="button"
            aria-label={`Nghe ${phrase}`}
            onClick={() => speak(speakable(phrase))}
            className="grid size-11 place-items-center rounded-full text-link"
          >
            <Volume2 className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  )
})
