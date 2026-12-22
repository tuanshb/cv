import type { PhraseEntry } from './types'

/** Mặt trước của thẻ: từ, nghĩa, hoặc chỉ có tiếng. */
export type Face = 'word' | 'meaning' | 'listen'
export const isFace = (v: unknown): v is Face => v === 'word' || v === 'meaning' || v === 'listen'

export const ROUND_SIZES = [10, 15, 20, 30] as const
export const DEFAULT_ROUND_SIZE = 15
/** Thẻ chưa nhớ gặp lại sau chừng này thẻ khác. */
const REPEAT_AFTER = 5

export interface Round {
  /** Thẻ còn phải học, đầu hàng là thẻ đang hiện. */
  queue: number[]
  total: number
  remembered: number
  misses: number
  previous: Round | null
}

export function startRound(ids: number[]): Round {
  return { queue: ids, total: ids.length, remembered: 0, misses: 0, previous: null }
}

export function rate(round: Round, ok: boolean): Round {
  const [card, ...rest] = round.queue
  if (card === undefined) return round
  if (ok) return { ...round, queue: rest, remembered: round.remembered + 1, previous: round }
  const at = Math.min(REPEAT_AFTER, rest.length)
  return {
    ...round,
    queue: [...rest.slice(0, at), card, ...rest.slice(at)],
    misses: round.misses + 1,
    previous: round,
  }
}

export interface Deck {
  /** Một cấp độ, hoặc null là mọi cấp. */
  level: string | null
  starred: boolean
  situation: string | null
}

export function deckEntries(entries: PhraseEntry[], deck: Deck, stars: ReadonlySet<number>) {
  return entries.filter(
    (e) =>
      (deck.level === null || e.level === deck.level) &&
      (!deck.starred || stars.has(e.id)) &&
      (deck.situation === null || e.situations.includes(deck.situation)),
  )
}

/** Lấy thẻ chưa nhớ trước, theo số thứ tự; bộ đã nhớ hết thì ôn lại từ đầu. */
export function pickRound(deck: PhraseEntry[], remembered: ReadonlySet<number>, size: number): number[] {
  const fresh = deck.filter((e) => !remembered.has(e.id))
  return (fresh.length > 0 ? fresh : deck).slice(0, size).map((e) => e.id)
}
