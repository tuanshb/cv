import Dexie, { type EntityTable } from 'dexie'

export interface StarRow {
  /** `<bộ>:<id cụm>`, để sao của các bộ không lẫn nhau. */
  key: string
  collection: string
  phraseId: number
  starredAt: number
}

/** Trạng thái flashcard hiện tại của một cụm. */
export interface CardRow {
  key: string
  collection: string
  phraseId: number
  remembered: boolean
  reviews: number
  misses: number
  reviewedAt: number
}

/** Nhật ký học, chỉ thêm vào, làm nguồn cho trang thống kê. */
export interface StudyEvent {
  id: number
  collection: string
  phraseId: number
  kind: 'flashcard'
  ok: boolean
  at: number
}

export const rowKey = (collection: string, phraseId: number) => `${collection}:${phraseId}`

export const db = new Dexie('everyday-american') as Dexie & {
  stars: EntityTable<StarRow, 'key'>
  cards: EntityTable<CardRow, 'key'>
  events: EntityTable<StudyEvent, 'id'>
}

db.version(1).stores({ stars: 'key, collection' })
db.version(2).stores({
  stars: 'key, collection',
  cards: 'key, collection',
  events: '++id, [collection+at]',
})

let asked = false
/** Xin trình duyệt đừng tự xoá dữ liệu học khi máy thiếu chỗ. */
export function askToPersist(): void {
  if (asked) return
  asked = true
  void navigator.storage?.persist?.().catch(() => undefined)
}
