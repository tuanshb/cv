import { mergeProgress, readBackup, toBackup } from './backup'
import { askToPersist, db, rowKey, type StudyEvent } from './db'
import { dayOf, type ProgressRows } from './progress'

/** Ghi một lần làm bài. Lỗi lưu trữ không được làm hỏng việc học nên chỉ trả về false. */
export async function recordStudy(event: Omit<StudyEvent, 'id' | 'at'>): Promise<boolean> {
  askToPersist()
  try {
    await db.events.add({ ...event, at: Date.now() })
    return true
  } catch {
    return false
  }
}

export const studyHistory = (collection: string, phraseId: number): Promise<StudyEvent[]> =>
  db.events.where('[collection+phraseId]').equals([collection, phraseId]).toArray()

export function recordVisit(collection: string, phraseId: number): void {
  const key = rowKey(collection, phraseId)
  void db
    .transaction('rw', db.visits, async () => {
      const opens = ((await db.visits.get(key))?.opens ?? 0) + 1
      await db.visits.put({ key, collection, phraseId, opens, openedAt: Date.now() })
    })
    .catch(() => undefined)
}

export function addStudySeconds(collection: string, seconds: number): void {
  const day = dayOf(Date.now())
  const key = `${collection}:${day}`
  void db
    .transaction('rw', db.days, async () => {
      const before = (await db.days.get(key))?.seconds ?? 0
      await db.days.put({ key, collection, day, seconds: before + seconds })
    })
    .catch(() => undefined)
}

export async function readProgress(collection?: string): Promise<ProgressRows> {
  const rows = <T extends { collection: string }>(list: T[]) =>
    collection === undefined ? list : list.filter((r) => r.collection === collection)
  const [stars, cards, events, visits, days] = await Promise.all([
    db.stars.toArray(),
    db.cards.toArray(),
    db.events.toArray(),
    db.visits.toArray(),
    db.days.toArray(),
  ])
  return {
    stars: rows(stars),
    cards: rows(cards),
    events: rows(events),
    visits: rows(visits),
    days: rows(days),
  }
}

/** Đưa file tiến độ cho người dùng: bảng chia sẻ trên điện thoại, tải xuống trên máy tính. */
export async function exportProgress(): Promise<void> {
  const now = new Date()
  const text = JSON.stringify(toBackup(await readProgress(), now))
  const file = new File([text], `everyday-american-${dayOf(now)}.json`, { type: 'application/json' })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

const TABLES = [db.stars, db.cards, db.events, db.visits, db.days]

/** Gộp file vào tiến độ đang có, không xoá gì. Trả về số lượt học mới. */
export async function importProgress(text: string): Promise<number> {
  const file = readBackup(text)
  return db.transaction('rw', TABLES, async () => {
    const merged = mergeProgress(await readProgress(), file)
    await Promise.all([
      db.stars.bulkPut(merged.stars),
      db.cards.bulkPut(merged.cards),
      db.visits.bulkPut(merged.visits),
      db.days.bulkPut(merged.days),
      db.events.bulkAdd(merged.events),
    ])
    return merged.events.length
  })
}

export const clearProgress = () =>
  db.transaction('rw', TABLES, async () => {
    await Promise.all(TABLES.map((t) => t.clear()))
  })
