import { X } from 'lucide-react'
import { useState } from 'react'
import { useCollectionKind } from '../../hooks/useCollectionKind'
import { useSetting } from '../../hooks/useSetting'
import type { CardRow } from '../../lib/db'
import {
  deckEntries,
  DEFAULT_ROUND_SIZE,
  pickRound,
  ROUND_SIZES,
  type Deck,
  type Face,
} from '../../lib/flashcards'
import { planRound, startedToday } from '../../lib/srs'
import { formatNumber } from '../../lib/text'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { CardStats } from './CardStats'

interface Props {
  meta: CollectionMeta
  entries: PhraseEntry[]
  stars: ReadonlySet<number>
  remembered: ReadonlySet<number>
  cards: ReadonlyMap<number, CardRow>
  face: Face
  onFace: (face: Face) => void
  onReset: (id: number) => void
  deck: Deck
  onDeck: (deck: Deck) => void
  onStart: (ids: number[]) => void
  onClose: () => void
}

const isSize = (v: unknown): v is number => (ROUND_SIZES as readonly unknown[]).includes(v)
const FEW = 5
const FACES: { value: Face; label: string }[] = [
  { value: 'word', label: 'Từ → Nghĩa' },
  { value: 'meaning', label: 'Nghĩa → Từ' },
  { value: 'listen', label: 'Nghe → Từ' },
]

const pill = (on: boolean) =>
  `h-10 rounded-full border px-3.5 text-sm ${
    on ? 'border-navy bg-navy font-semibold text-white' : 'border-line bg-surface'
  }`

export function DeckPicker(props: Props) {
  const { meta, entries, stars, remembered, cards, face, onFace, onReset } = props
  const { deck, onDeck, onStart, onClose } = props
  const { words, grammar, unit } = useCollectionKind()
  const [now] = useState(Date.now)
  const [size, setSize] = useSetting('roundSize', DEFAULT_ROUND_SIZE, isSize)
  const [expanded, setExpanded] = useState(false)

  const choices: { label: string; level: string | null; starred: boolean }[] = [
    { label: 'Mọi cấp', level: null, starred: false },
    ...meta.levels.map((l) => ({ label: l.label, level: l.id, starred: false })),
    { label: 'Đã gắn sao', level: null, starred: true },
  ]
  const known = (list: PhraseEntry[]) => list.filter((e) => remembered.has(e.id)).length
  const base = deckEntries(entries, { ...deck, situation: null }, stars)
  const chosen = deckEntries(entries, deck, stars)
  // Bộ từ ôn giãn cách: thẻ đến hạn trước, rồi từ mới trong hạn mức của ngày.
  const started = startedToday(cards, now)
  const today = planRound(chosen, cards, size - started, now)
  const done = words && today.due.length + today.fresh.length === 0
  const plan = done ? planRound(chosen, cards, size, now) : today
  const round = words ? [...plan.due, ...plan.fresh] : pickRound(chosen, remembered, size)
  const allKnown = !words && chosen.length > 0 && known(chosen) === chosen.length
  const situations = meta.situations.filter((s, i) => expanded || i < FEW || s === deck.situation)

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-line px-4 pt-[env(safe-area-inset-top)]">
        <h2 className="flex h-13 items-center text-lg font-extrabold text-heading">Flashcard</h2>
        <button
          type="button"
          aria-label="Đóng Flashcard"
          onClick={onClose}
          className="-mr-2 grid size-11 place-items-center rounded-full"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-2xl px-4 py-5">
          <h3 className="font-bold text-heading">Chọn bộ thẻ</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {choices.map((c) => {
              const list = deckEntries(entries, { level: c.level, starred: c.starred, situation: null }, stars)
              const n = known(list)
              const on = deck.level === c.level && deck.starred === c.starred
              return (
                <button
                  key={c.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onDeck({ ...deck, level: c.level, starred: c.starred })}
                  className={`rounded-xl border-2 px-4 py-3 text-left ${on ? 'border-navy bg-tint' : 'border-line'}`}
                >
                  <span className="block font-bold text-heading">{c.label}</span>
                  <span className="block text-sm text-muted tabular-nums">
                    {formatNumber(list.length)} thẻ · đã nhớ {formatNumber(n)}
                  </span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full bg-(--ipa-on)"
                      style={{ width: `${list.length ? (n / list.length) * 100 : 0}%` }}
                    />
                  </span>
                </button>
              )
            })}
          </div>

          <h3 className="mt-6 font-bold text-heading">{grammar ? 'Nhóm' : words ? 'Chủ đề' : 'Tình huống'}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={deck.situation === null}
              onClick={() => onDeck({ ...deck, situation: null })}
              className={pill(deck.situation === null)}
            >
              Tất cả {formatNumber(base.length)}
            </button>
            {situations.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={deck.situation === s}
                onClick={() => onDeck({ ...deck, situation: deck.situation === s ? null : s })}
                className={pill(deck.situation === s)}
              >
                {s} {formatNumber(base.filter((e) => e.situations.includes(s)).length)}
              </button>
            ))}
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="h-10 px-2 text-sm font-semibold text-link"
            >
              {expanded ? 'Thu gọn' : 'Xem thêm'}
            </button>
          </div>

          {words && (
            <>
              <h3 className="mt-6 font-bold text-heading">Kiểu thẻ</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {FACES.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={face === f.value}
                    onClick={() => onFace(f.value)}
                    className={pill(face === f.value)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <h3 className="mt-6 font-bold text-heading">{words ? 'Từ mới mỗi ngày' : 'Số thẻ mỗi lượt'}</h3>
          <div className="mt-2 flex gap-2">
            {ROUND_SIZES.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={size === n}
                onClick={() => setSize(n)}
                className={pill(size === n)}
              >
                {n}
              </button>
            ))}
          </div>
          {words && <CardStats deck={chosen} cards={cards} now={now} onReset={onReset} />}
        </div>
      </div>
      <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl text-center">
          {round.length > 0 ? (
            <>
              {allKnown && (
                <p className="mb-2 text-sm text-muted">Bạn đã nhớ hết bộ này. Lượt này sẽ ôn lại từ đầu.</p>
              )}
              {words && (
                <p className="mb-2 text-sm text-muted tabular-nums">
                  {done
                    ? `Hôm nay bạn đã học đủ ${formatNumber(started)} từ mới và không còn thẻ đến hạn.`
                    : `${formatNumber(plan.dueTotal)} thẻ đến hạn · ${formatNumber(plan.fresh.length)} từ mới`}
                </p>
              )}
              <button
                type="button"
                onClick={() => onStart(round)}
                className="h-12 w-full rounded-full bg-navy font-bold text-white"
              >
                {done ? 'Học thêm' : allKnown ? 'Ôn lại' : 'Bắt đầu học'} {round.length} thẻ
              </button>
            </>
          ) : (
            <p className="py-3 text-muted">
              {deck.starred && stars.size === 0
                ? `Bạn chưa gắn sao ${unit} nào. Gắn sao ở danh sách để ôn riêng các ${unit} đó.`
                : chosen.length > 0
                  ? 'Bộ này không còn từ mới, và hôm nay không có thẻ nào đến hạn.'
                  : `Không có thẻ nào trong lựa chọn này. Hãy chọn ${grammar ? 'nhóm' : words ? 'chủ đề' : 'tình huống'} khác.`}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
