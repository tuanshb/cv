import type { CardRow, DayRow, StarRow, StudyEvent, VisitRow } from './db'
import type { ProgressRows } from './progress'

const APP = 'everyday-american'

export interface Backup extends ProgressRows {
  app: typeof APP
  version: 1
  exportedAt: string
}

/** Chỉ gồm tiến độ học. Key AI và giọng đã tạo không bao giờ nằm trong file này. */
export function toBackup(rows: ProgressRows, now: Date): Backup {
  const { stars, cards, events, visits, days } = rows
  return { app: APP, version: 1, exportedAt: now.toISOString(), stars, cards, events, visits, days }
}

type Row = Record<string, unknown>
const isText = (v: unknown) => typeof v === 'string' && v.length < 5000
const isNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const isFlag = (v: unknown) => typeof v === 'boolean'
const optional = (check: (v: unknown) => boolean) => (v: unknown) => v === undefined || check(v)

const base = { collection: isText, phraseId: isNumber }
const SHAPES = {
  stars: { ...base, key: isText, starredAt: isNumber },
  cards: {
    ...base,
    key: isText,
    remembered: isFlag,
    reviews: isNumber,
    misses: isNumber,
    reviewedAt: isNumber,
    dueAt: optional(isNumber),
    interval: optional(isNumber),
    firstAt: optional(isNumber),
  },
  events: {
    ...base,
    kind: (v: unknown) => ['flashcard', 'rewrite', 'sentence', 'translate', 'grammar', 'pronunciation'].includes(v as string),
    ok: isFlag,
    at: isNumber,
    item: optional(isNumber),
    score: optional(isNumber),
    answer: optional(isText),
  },
  visits: { ...base, key: isText, opens: isNumber, openedAt: isNumber },
  days: { collection: isText, key: isText, day: isText, seconds: isNumber },
}

/** Đọc file sao lưu; ném lỗi nếu không phải file của ứng dụng này hoặc bị hỏng. */
export function readBackup(text: string): Backup {
  let data: Row
  try {
    data = JSON.parse(text) as Row
  } catch {
    throw new Error('File này không phải file tiến độ, hoặc đã bị hỏng.')
  }
  if (typeof data !== 'object' || data === null || data.app !== APP)
    throw new Error('File này không phải file tiến độ của Everyday American.')
  if (data.version !== 1)
    throw new Error('File này do phiên bản mới hơn tạo ra. Hãy cập nhật ứng dụng trước.')

  const rows = <T>(name: keyof typeof SHAPES): T[] => {
    const shape = Object.entries(SHAPES[name])
    const list = data[name]
    if (!Array.isArray(list)) throw new Error('File tiến độ bị thiếu dữ liệu.')
    return (list as Row[]).map((row) => {
      if (typeof row !== 'object' || row === null || !shape.every(([field, check]) => check(row[field])))
        throw new Error('File tiến độ có dòng không hợp lệ.')
      // Chỉ giữ những trường đã biết.
      return Object.fromEntries(
        shape.filter(([field]) => row[field] !== undefined).map(([field]) => [field, row[field]]),
      ) as T
    })
  }
  return {
    app: APP,
    version: 1,
    exportedAt: String(data.exportedAt),
    stars: rows<StarRow>('stars'),
    cards: rows<CardRow>('cards'),
    events: rows<StudyEvent>('events'),
    visits: rows<VisitRow>('visits'),
    days: rows<DayRow>('days'),
  }
}

/** Gộp theo khoá; trùng thì lấy dòng "mới" hơn, nên nhập cùng một file nhiều lần không đổi kết quả. */
function mergeBy<T extends { key: string }>(mine: T[], theirs: T[], newer: (a: T, b: T) => boolean): T[] {
  const rows = new Map(mine.map((r) => [r.key, r]))
  for (const r of theirs) {
    const old = rows.get(r.key)
    if (!old || newer(r, old)) rows.set(r.key, r)
  }
  return [...rows.values()]
}

const eventKey = (e: Omit<StudyEvent, 'id'>) =>
  [e.collection, e.phraseId, e.kind, e.item ?? '', e.at].join('|')

/** Kết quả gộp tiến độ trên máy với file; `events` chỉ gồm các dòng máy chưa có. */
export function mergeProgress(mine: ProgressRows, theirs: ProgressRows): ProgressRows {
  const seen = new Set(mine.events.map(eventKey))
  return {
    stars: mergeBy(mine.stars, theirs.stars, () => false),
    cards: mergeBy(mine.cards, theirs.cards, (a, b) => a.reviewedAt > b.reviewedAt),
    visits: mergeBy(mine.visits, theirs.visits, (a, b) => a.openedAt > b.openedAt),
    days: mergeBy(mine.days, theirs.days, (a, b) => a.seconds > b.seconds),
    events: theirs.events.filter((e) => {
      const key = eventKey(e)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    }),
  }
}
