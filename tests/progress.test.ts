import { describe, expect, it } from 'vitest'
import { mergeProgress, readBackup, toBackup } from '../src/lib/backup'
import type { StudyEvent } from '../src/lib/db'
import { computeStats, learnedPhrases, shiftDay, streakOf, type ProgressRows } from '../src/lib/progress'
import type { PhraseEntry } from '../src/lib/types'

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime()
let id = 0
const event = (
  phraseId: number,
  kind: StudyEvent['kind'],
  ok: boolean,
  more: Partial<StudyEvent> = {},
): StudyEvent => ({
  id: ++id,
  collection: 'c',
  phraseId,
  kind,
  ok,
  at: at(22),
  ...more,
})
const card = (phraseId: number, remembered: boolean, reviewedAt = 1) => ({
  key: `c:${phraseId}`,
  collection: 'c',
  phraseId,
  remembered,
  reviews: 1,
  misses: 0,
  reviewedAt,
})
const entry = (n: number, level: string, situations: string[]): PhraseEntry => ({
  id: n,
  phrase: `p${n}`,
  level,
  type: 't',
  situations,
  meanings: [],
  alias_ids: [],
})
const rows = (more: Partial<ProgressRows>): ProgressRows => ({
  stars: [],
  cards: [],
  events: [],
  visits: [],
  days: [],
  ...more,
})

describe('định nghĩa đã học', () => {
  it('Flashcard đã nhớ, đủ ba câu viết lại, hoặc một câu tự đặt', () => {
    const events = [
      event(2, 'rewrite', true, { item: 0, score: 90 }),
      event(2, 'rewrite', false, { item: 1, score: 60 }),
      event(2, 'rewrite', true, { item: 2, score: 90 }),
      event(3, 'rewrite', true, { item: 0, score: 90 }),
      event(3, 'rewrite', true, { item: 0, score: 95 }),
      event(4, 'sentence', true, { score: 80 }),
      event(5, 'sentence', false, { score: 10 }),
      event(6, 'pronunciation', true, { score: 95 }),
    ]
    const learned = learnedPhrases([card(1, true), card(7, false)], events)
    expect([...learned].sort()).toEqual([1, 2, 4])
  })
})

describe('chuỗi ngày học', () => {
  it('tính tới hôm nay hoặc hôm qua, và đứt khi bỏ một ngày', () => {
    expect(streakOf(new Set(['2026-12-22', '2026-12-21', '2026-12-19']), '2026-12-22')).toBe(2)
    expect(streakOf(new Set(['2026-12-21', '2026-12-20']), '2026-12-22')).toBe(2)
    expect(streakOf(new Set(['2026-12-20']), '2026-12-22')).toBe(0)
  })
  it('qua được cuối tháng và cuối năm', () => {
    expect(shiftDay('2027-01-01', -1)).toBe('2026-12-31')
    expect(shiftDay('2028-02-28', 1)).toBe('2028-02-29')
  })
})

it('thống kê khớp với lịch sử', () => {
  const entries = [
    entry(1, 'A', ['Ăn uống']),
    entry(2, 'A', ['Du lịch', 'Ăn uống']),
    entry(3, 'B', ['Du lịch']),
  ]
  const s = computeStats(
    entries,
    rows({
      cards: [card(1, true), card(3, false)],
      events: [
        event(1, 'flashcard', true, { at: at(21) }),
        event(3, 'flashcard', false),
        event(2, 'rewrite', true, { item: 0, score: 100 }),
        event(2, 'sentence', false, { score: 20 }),
        event(2, 'pronunciation', true, { score: 85 }),
      ],
      days: [{ key: 'c:2026-12-22', collection: 'c', day: '2026-12-22', seconds: 90 }],
    }),
    at(22, 20),
  )
  expect(s).toMatchObject({ learned: 1, total: 3, streak: 2, practice: { tries: 2, ok: 1 } })
  expect(s.byKind.flashcard).toEqual({ tries: 2, ok: 1 })
  expect(s.byKind.pronunciation).toEqual({ tries: 1, ok: 1 })
  expect(s.levels).toEqual([
    { id: 'A', learned: 1, total: 2 },
    { id: 'B', learned: 0, total: 1 },
  ])
  expect(s.situations.map((x) => [x.name, x.count])).toEqual([
    ['Ăn uống', 2],
    ['Du lịch', 2],
  ])
  expect(s.days).toEqual([
    { day: '2026-12-22', events: 4, seconds: 90 },
    { day: '2026-12-21', events: 1, seconds: 0 },
  ])
})

describe('sao lưu', () => {
  const mine = rows({ cards: [card(1, true, 5)], events: [event(1, 'flashcard', true, { at: 5 })] })
  const file = () => JSON.stringify(toBackup(mine, new Date(0)))

  it('nhập lại file của chính máy này không nhân đôi dữ liệu', () => {
    const merged = mergeProgress(mine, readBackup(file()))
    expect(merged.events).toEqual([])
    expect(merged.cards).toEqual(mine.cards)
  })
  it('giữ kết quả mới hơn khi hai máy khác nhau', () => {
    expect(mergeProgress(mine, rows({ cards: [card(1, false, 4)] })).cards[0]?.remembered).toBe(true)
    expect(mergeProgress(mine, rows({ cards: [card(1, false, 6)] })).cards[0]?.remembered).toBe(false)
  })
  it('file không chứa key AI, và bỏ các trường lạ khi nhập', () => {
    const dirty = { ...mine, apiKeys: [{ secret: 'sk-1' }] }
    expect(JSON.stringify(toBackup(dirty, new Date(0)))).not.toContain('sk-1')
    const edited = JSON.parse(file()) as { cards: Record<string, unknown>[] }
    if (edited.cards[0]) edited.cards[0].extra = 1
    expect(readBackup(JSON.stringify(edited)).cards[0]).toEqual(card(1, true, 5))
  })
  it('từ chối file lạ hoặc hỏng', () => {
    for (const bad of [
      '',
      '[]',
      'null',
      '{"app":"khác"}',
      file().replace('"version":1', '"version":2'),
      file().replace('"at":5', '"at":"5"'),
    ])
      expect(() => readBackup(bad)).toThrow(/File/)
  })
})
