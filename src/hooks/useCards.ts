import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { askToPersist, db, rowKey, type CardRow } from '../lib/db'
import { reschedule } from '../lib/srs'

/** Kết quả của thẻ sau một lần trả lời; bộ ôn giãn cách có thêm lịch ôn. */
function answered(
  before: CardRow | undefined,
  card: { collection: string; phraseId: number; ok: boolean; at: number; spaced: boolean },
): CardRow {
  const { collection, phraseId, ok, at, spaced } = card
  return {
    key: rowKey(collection, phraseId),
    collection,
    phraseId,
    remembered: ok,
    reviews: (before?.reviews ?? 0) + 1,
    misses: (before?.misses ?? 0) + (ok ? 0 : 1),
    reviewedAt: at,
    ...(spaced && reschedule(before, ok, at)),
  }
}

/** Ghi kết quả một thẻ; trả về hàm hoàn tác đúng lần ghi đó. */
function saveResult(card: Parameters<typeof answered>[1]) {
  const { collection, phraseId, ok, at } = card
  const key = rowKey(collection, phraseId)
  return db.transaction('rw', db.cards, db.events, async () => {
    const before = await db.cards.get(key)
    await db.cards.put(answered(before, card))
    const eventId = await db.events.add({ collection, phraseId, kind: 'flashcard', ok, at })
    return () =>
      db.transaction('rw', db.cards, db.events, async () => {
        await (before ? db.cards.put(before) : db.cards.delete(key))
        await db.events.delete(eventId)
      })
  })
}

/** Các thẻ đã học của một bộ và việc ghi kết quả. `spaced`: bộ ôn giãn cách. */
export function useCards(collection: string, spaced: boolean) {
  const [cards, setCards] = useState<ReadonlyMap<number, CardRow>>(new Map())
  const [failed, setFailed] = useState(false)
  const undos = useRef<
    { phraseId: number; was: CardRow | undefined; undo: Promise<(() => Promise<void>) | null> }[]
  >([])

  useEffect(() => {
    let active = true
    db.cards
      .where('collection')
      .equals(collection)
      .toArray()
      .then((rows) => {
        if (active) setCards(new Map(rows.map((r) => [r.phraseId, r])))
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [collection])

  const put = useCallback((phraseId: number, row: CardRow | undefined) => {
    setCards((now) => {
      const next = new Map(now)
      if (row) next.set(phraseId, row)
      else next.delete(phraseId)
      return next
    })
  }, [])

  const record = useCallback(
    (phraseId: number, ok: boolean) => {
      askToPersist()
      const was = cards.get(phraseId)
      const card = { collection, phraseId, ok, at: Date.now(), spaced }
      undos.current.push({
        phraseId,
        was,
        undo: saveResult(card).catch(() => {
          setFailed(true)
          return null
        }),
      })
      put(phraseId, answered(was, card))
    },
    [cards, collection, put, spaced],
  )

  const undo = useCallback(() => {
    const last = undos.current.pop()
    if (!last) return
    put(last.phraseId, last.was)
    last.undo.then((run) => run?.()).catch(() => setFailed(true))
  }, [put])

  /** Đưa một thẻ về như chưa học. Lịch sử học vẫn giữ. */
  const reset = useCallback(
    (phraseId: number) => {
      put(phraseId, undefined)
      Promise.resolve(db.cards.delete(rowKey(collection, phraseId))).catch(() => setFailed(true))
    },
    [collection, put],
  )

  const remembered = useMemo(
    () => new Set([...cards.values()].filter((c) => c.remembered).map((c) => c.phraseId)),
    [cards],
  )

  return { cards, remembered, record, undo, reset, failed }
}
