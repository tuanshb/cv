import { describe, expect, it } from 'vitest'
import type { CardRow } from '../src/lib/db'
import { forecast, isDue, nextInterval, planRound, reschedule, startedToday } from '../src/lib/srs'
import type { PhraseEntry } from '../src/lib/types'

const now = new Date(2026, 11, 22, 20).getTime()
const DAY = 86_400_000
const card = (phraseId: number, more: Partial<CardRow> = {}): CardRow => ({
  key: `c:${phraseId}`,
  collection: 'c',
  phraseId,
  remembered: true,
  reviews: 1,
  misses: 0,
  reviewedAt: now,
  ...more,
})
const deck = [1, 2, 3, 4, 5].map(
  (id): PhraseEntry => ({ id, phrase: `w${id}`, level: 'A1', type: '', situations: [], meanings: [], alias_ids: [] }),
)
const map = (...cards: CardRow[]) => new Map(cards.map((c) => [c.phraseId, c]))

describe('ôn giãn cách', () => {
  it('nhớ thì giãn dần từ 3 ngày, quên thì bắt đầu lại', () => {
    const intervals: number[] = []
    let c: CardRow | undefined
    for (let i = 0; i < 4; i++) {
      c = card(1, reschedule(c, true, now))
      intervals.push(c.interval ?? 0)
    }
    expect(intervals).toEqual([3, 7, 15, 33])
    const missed = card(1, reschedule(c, false, now))
    expect(isDue(missed, now)).toBe(true)
    expect(nextInterval(missed)).toBe(3)
    expect(nextInterval({ interval: 170 })).toBe(180)
  })
  it('đến hạn tính theo ngày chứ không theo giờ', () => {
    const c = card(1, reschedule(undefined, true, now))
    expect(isDue(c, now + 2 * DAY)).toBe(false)
    expect(isDue(c, now + 3 * DAY - 10 * 3_600_000)).toBe(true)
  })
  it('lượt học gồm thẻ đến hạn lâu nhất trước, rồi từ mới', () => {
    const cards = map(card(1, { dueAt: now - DAY }), card(2, { dueAt: now + 5 * DAY }), card(4, { dueAt: now - 3 * DAY }))
    expect(planRound(deck, cards, 1, now)).toEqual({ due: [4, 1], fresh: [3], dueTotal: 2 })
    expect(planRound(deck, cards, -2, now).fresh).toEqual([])
  })
  it('đếm từ mới trong ngày và dự báo ôn', () => {
    const cards = map(
      card(1, { firstAt: now, dueAt: now + 3 * DAY }),
      card(2, { firstAt: now - DAY, dueAt: now - 9 * DAY }),
    )
    expect(startedToday(cards, now)).toBe(1)
    expect(forecast(cards.values(), 7, now)).toEqual([1, 0, 0, 1, 0, 0, 0])
  })
})
