import Dexie, { type EntityTable } from 'dexie'
import type { ApiKey } from './ai/types'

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
  /** Ba trường dưới chỉ có ở bộ ôn giãn cách. */
  dueAt?: number
  /** Số ngày tới lần ôn sau, tính từ lần nhớ gần nhất; 0 là đang học lại. */
  interval?: number
  firstAt?: number
}

export type StudyKind = 'flashcard' | 'rewrite' | 'sentence' | 'translate' | 'grammar' | 'pronunciation'

/** Nhật ký học, chỉ thêm vào, làm nguồn cho lịch sử điểm và trang thống kê. */
export interface StudyEvent {
  id: number
  collection: string
  phraseId: number
  kind: StudyKind
  /** Flashcard: đã nhớ. Luyện câu: đúng. Phát âm: đạt chuẩn. */
  ok: boolean
  at: number
  /** Thứ tự bài nhỏ ở phần viết lại câu, dịch câu và luyện ngữ pháp. */
  item?: number
  score?: number
  /** Câu trả lời đã được chấm, để xem lại. */
  answer?: string
}

export interface VisitRow {
  key: string
  collection: string
  phraseId: number
  opens: number
  openedAt: number
}

/** Thời gian học của một ngày theo giờ địa phương, `day` dạng YYYY-MM-DD. */
export interface DayRow {
  key: string
  collection: string
  day: string
  seconds: number
}

/** Giọng Gemini đã tạo, giữ lại để nghe lại không tốn lượt. */
export interface ClipRow {
  key: string
  audio: ArrayBuffer
  mime: string
  at: number
}

export const rowKey = (collection: string, phraseId: number) => `${collection}:${phraseId}`

export const db = new Dexie('everyday-american') as Dexie & {
  stars: EntityTable<StarRow, 'key'>
  cards: EntityTable<CardRow, 'key'>
  events: EntityTable<StudyEvent, 'id'>
  visits: EntityTable<VisitRow, 'key'>
  days: EntityTable<DayRow, 'key'>
  clips: EntityTable<ClipRow, 'key'>
  apiKeys: EntityTable<ApiKey, 'id'>
}

db.version(1).stores({ stars: 'key, collection' })
db.version(2).stores({
  stars: 'key, collection',
  cards: 'key, collection',
  events: '++id, [collection+at]',
})
db.version(3).stores({
  events: '++id, [collection+at], [collection+phraseId]',
  visits: 'key, collection',
  days: 'key, collection',
  clips: 'key',
  apiKeys: 'id',
})

let asked = false
/** Xin trình duyệt đừng tự xoá dữ liệu học khi máy thiếu chỗ. */
export function askToPersist(): void {
  if (asked) return
  asked = true
  void navigator.storage?.persist?.().catch(() => undefined)
}
