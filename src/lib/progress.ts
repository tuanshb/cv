import type { CardRow, DayRow, StarRow, StudyEvent, StudyKind, VisitRow } from './db'
import type { PhraseEntry } from './types'

/** Số bài nhỏ của phần viết lại câu trong mỗi bài học. */
export const REWRITES = 3

/** Ngày theo giờ của máy, dạng YYYY-MM-DD. */
export function dayOf(time: number | Date): string {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Lùi hoặc tiến theo ngày lịch, không lệch khi đổi giờ mùa hè. */
export function shiftDay(day: string, by: number): string {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number)
  return dayOf(new Date(y, m - 1, d + by))
}

export function streakOf(days: ReadonlySet<string>, today: string): number {
  // Hôm nay chưa học thì chuỗi tính tới hôm qua vẫn còn.
  let day = days.has(today) ? today : shiftDay(today, -1)
  let count = 0
  while (days.has(day)) {
    count++
    day = shiftDay(day, -1)
  }
  return count
}

/** Câu được chấm từ "đúng một phần" trở lên thì coi là đã làm được. */
export const DONE_SCORE = 50

/**
 * Cụm đã học: đã nhớ ở Flashcard, hoặc làm xong ít nhất một điểm luyện tập
 * (đủ ba câu viết lại, hoặc một câu tự đặt). Chỉ mở bài xem thì không tính.
 */
export function learnedPhrases(cards: CardRow[], events: StudyEvent[]): Set<number> {
  const learned = new Set(cards.filter((c) => c.remembered).map((c) => c.phraseId))
  const rewrites = new Map<number, Set<number>>()
  for (const e of events) {
    if (!e.ok && (e.score ?? 0) < DONE_SCORE) continue
    if (e.kind === 'sentence') learned.add(e.phraseId)
    if (e.kind !== 'rewrite' || e.item === undefined) continue
    const items = rewrites.get(e.phraseId) ?? new Set()
    items.add(e.item)
    rewrites.set(e.phraseId, items)
    if (items.size >= REWRITES) learned.add(e.phraseId)
  }
  return learned
}

export interface Rate {
  tries: number
  ok: number
}

export interface Stats {
  learned: number
  total: number
  practice: Rate
  byKind: Record<StudyKind, Rate>
  streak: number
  levels: { id: string; learned: number; total: number }[]
  situations: { name: string; count: number }[]
  /** Mới nhất trước, chỉ gồm ngày có học. */
  days: { day: string; events: number; seconds: number }[]
  starred: number
  opened: number
}

export interface ProgressRows {
  stars: StarRow[]
  cards: CardRow[]
  events: StudyEvent[]
  visits: VisitRow[]
  days: DayRow[]
}

export function computeStats(entries: PhraseEntry[], rows: ProgressRows, now: number): Stats {
  const { cards, events } = rows
  const learned = learnedPhrases(cards, events)
  const known = entries.filter((e) => learned.has(e.id))
  const rate = (...kinds: StudyKind[]): Rate => {
    const list = events.filter((e) => kinds.includes(e.kind))
    return { tries: list.length, ok: list.filter((e) => e.ok).length }
  }

  const byDay = new Map<string, { events: number; seconds: number }>()
  const dayRow = (day: string) => {
    const row = byDay.get(day) ?? { events: 0, seconds: 0 }
    byDay.set(day, row)
    return row
  }
  for (const e of events) dayRow(dayOf(e.at)).events++
  const studied = new Set(byDay.keys())
  for (const d of rows.days) dayRow(d.day).seconds += d.seconds

  // Mỗi cụm chỉ tính một lần, để ôn nhiều lần một cụm không đẩy chủ đề của nó lên đầu.
  const touched = new Set(events.map((e) => e.phraseId))
  const situations = new Map<string, number>()
  for (const e of entries)
    if (touched.has(e.id)) for (const s of e.situations) situations.set(s, (situations.get(s) ?? 0) + 1)

  return {
    learned: known.length,
    total: entries.length,
    practice: rate('rewrite', 'sentence'),
    byKind: {
      rewrite: rate('rewrite'),
      sentence: rate('sentence'),
      pronunciation: rate('pronunciation'),
      flashcard: { tries: rate('flashcard').tries, ok: cards.filter((c) => c.remembered).length },
    },
    streak: streakOf(studied, dayOf(now)),
    levels: [...new Set(entries.map((e) => e.level))].sort().map((id) => ({
      id,
      learned: known.filter((e) => e.level === id).length,
      total: entries.filter((e) => e.level === id).length,
    })),
    situations: [...situations]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    days: [...byDay].map(([day, v]) => ({ day, ...v })).sort((a, b) => b.day.localeCompare(a.day)),
    starred: rows.stars.length,
    opened: rows.visits.length,
  }
}
