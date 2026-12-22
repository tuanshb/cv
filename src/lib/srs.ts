import type { CardRow } from './db'
import { dayOf, shiftDay } from './progress'
import type { PhraseEntry } from './types'

export const FIRST_INTERVAL = 3
const GROWTH = 2.2
const LONGEST = 180
const DAY = 86_400_000

type Memory = Pick<CardRow, 'interval'> | undefined

/** Số ngày tới lần ôn sau nếu lần này nhớ được: 3, 7, 15, 33… */
export const nextInterval = (card: Memory): number =>
  card?.interval ? Math.min(LONGEST, Math.round(card.interval * GROWTH)) : FIRST_INTERVAL

/** Lịch ôn sau một lần trả lời. Quên thì đến hạn ngay và bắt đầu lại từ khoảng ngắn nhất. */
export function reschedule(card: CardRow | undefined, ok: boolean, at: number) {
  const interval = ok ? nextInterval(card) : 0
  return { interval, dueAt: at + interval * DAY, firstAt: card?.firstAt ?? at }
}

/** Đến hạn tính theo ngày, để thẻ học buổi tối không phải chờ tới tối. */
export const isDue = (card: CardRow, now: number): boolean => dayOf(card.dueAt ?? 0) <= dayOf(now)

type Cards = ReadonlyMap<number, CardRow>

/** Số từ mới đã bắt đầu học hôm nay. */
export const startedToday = (cards: Cards, now: number): number =>
  [...cards.values()].filter((c) => c.firstAt !== undefined && dayOf(c.firstAt) === dayOf(now)).length

/** Một lượt không nên quá dài; thẻ đến hạn còn lại để lượt sau. */
const MAX_DUE = 50

export interface Plan {
  due: number[]
  fresh: number[]
  /** Tổng số thẻ đến hạn của bộ, có thể nhiều hơn số đưa vào lượt này. */
  dueTotal: number
}

/** Thẻ đến hạn lâu nhất đứng trước, rồi tới từ mới theo số thứ tự. */
export function planRound(deck: PhraseEntry[], cards: Cards, newLimit: number, now: number): Plan {
  const due = deck
    .flatMap((e) => {
      const card = cards.get(e.id)
      return card && isDue(card, now) ? [card] : []
    })
    .sort((a, b) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
    .map((c) => c.phraseId)
  const fresh = deck.filter((e) => !cards.has(e.id)).slice(0, Math.max(0, newLimit))
  return { due: due.slice(0, MAX_DUE), fresh: fresh.map((e) => e.id), dueTotal: due.length }
}

/** Số thẻ sẽ đến hạn trong từng ngày tới; thẻ quá hạn tính vào hôm nay. */
export function forecast(cards: Iterable<CardRow>, days: number, now: number): number[] {
  const today = dayOf(now)
  const at = new Map(Array.from({ length: days }, (_, i) => [shiftDay(today, i), i]))
  const counts = new Array<number>(days).fill(0)
  for (const c of cards) {
    const day = dayOf(c.dueAt ?? 0)
    const i = day < today ? 0 : at.get(day)
    if (i !== undefined) counts[i] = (counts[i] ?? 0) + 1
  }
  return counts
}
