import type { CardRow, DayRow, StarRow, StudyEvent, StudyKind, VisitRow } from './db'
import { TASKS_TO_LEARN, taskTypeAt } from './grammar'
import type { GrammarTaskType, PhraseEntry } from './types'

/** Số bài nhỏ của phần viết lại câu trong mỗi bài học. */
export const REWRITES = 3
/** Số câu dịch của mỗi nghĩa trong bài học từ đơn. */
export const TRANSLATIONS = 3

/** Số thứ tự câu dịch trong cả bài, để lịch sử các nghĩa không lẫn nhau. */
export const practiceItem = (senseNo: number, index: number) => (senseNo - 1) * TRANSLATIONS + index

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

/** Số câu khác nhau phải làm được để tính là xong một điểm luyện tập. */
const NEEDED: Partial<Record<StudyKind, number>> = {
  rewrite: REWRITES,
  translate: TRANSLATIONS,
  grammar: TASKS_TO_LEARN,
}

/**
 * Đã học: đã nhớ ở Flashcard, hoặc làm xong ít nhất một điểm luyện tập
 * (đủ ba câu viết lại, một câu tự đặt, đủ ba câu dịch của một nghĩa, hoặc 8 trong 10 câu ngữ pháp). Chỉ mở bài xem thì không tính.
 */
export function learnedPhrases(cards: CardRow[], events: StudyEvent[]): Set<number> {
  const learned = new Set(cards.filter((c) => c.remembered).map((c) => c.phraseId))
  const done = new Map<string, Set<number>>()
  for (const e of events) {
    if (!e.ok && (e.score ?? 0) < DONE_SCORE) continue
    if (e.kind === 'sentence') learned.add(e.phraseId)
    const needed = NEEDED[e.kind]
    if (needed === undefined || e.item === undefined) continue
    const part = e.kind === 'translate' ? Math.floor(e.item / TRANSLATIONS) : 0
    const key = `${e.phraseId}:${e.kind}:${part}`
    const items = done.get(key) ?? new Set()
    items.add(e.item)
    done.set(key, items)
    if (items.size >= needed) learned.add(e.phraseId)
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
  /** Luyện ngữ pháp, tách theo loại câu. */
  grammar: Record<GrammarTaskType, Rate>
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
  const count = (list: StudyEvent[]): Rate => ({ tries: list.length, ok: list.filter((e) => e.ok).length })
  const rate = (...kinds: StudyKind[]): Rate => count(events.filter((e) => kinds.includes(e.kind)))
  const tasks = (type: GrammarTaskType) =>
    count(events.filter((e) => e.kind === 'grammar' && taskTypeAt(e.item ?? 0) === type))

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
    practice: rate('rewrite', 'sentence', 'translate', 'grammar'),
    byKind: {
      rewrite: rate('rewrite'),
      sentence: rate('sentence'),
      translate: rate('translate'),
      grammar: rate('grammar'),
      pronunciation: rate('pronunciation'),
      flashcard: { tries: rate('flashcard').tries, ok: cards.filter((c) => c.remembered).length },
    },
    grammar: { fill: tasks('fill'), rewrite: tasks('rewrite'), translate: tasks('translate') },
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
