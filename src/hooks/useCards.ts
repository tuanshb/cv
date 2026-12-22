import { useCallback, useEffect, useRef, useState } from 'react'
import { askToPersist, db, rowKey } from '../lib/db'

/** Ghi kết quả một thẻ; trả về hàm hoàn tác đúng lần ghi đó. */
function saveResult(collection: string, phraseId: number, ok: boolean) {
  const key = rowKey(collection, phraseId)
  return db.transaction('rw', db.cards, db.events, async () => {
    const before = await db.cards.get(key)
    const at = Date.now()
    await db.cards.put({
      key,
      collection,
      phraseId,
      remembered: ok,
      reviews: (before?.reviews ?? 0) + 1,
      misses: (before?.misses ?? 0) + (ok ? 0 : 1),
      reviewedAt: at,
    })
    const eventId = await db.events.add({ collection, phraseId, kind: 'flashcard', ok, at })
    return () =>
      db.transaction('rw', db.cards, db.events, async () => {
        await (before ? db.cards.put(before) : db.cards.delete(key))
        await db.events.delete(eventId)
      })
  })
}

/** Các thẻ đã nhớ của một bộ và việc ghi kết quả học. */
export function useCards(collection: string) {
  const [remembered, setRemembered] = useState<ReadonlySet<number>>(new Set())
  const [failed, setFailed] = useState(false)
  const undos = useRef<{ phraseId: number; was: boolean; undo: Promise<(() => Promise<void>) | null> }[]>([])

  useEffect(() => {
    let active = true
    db.cards
      .where('collection')
      .equals(collection)
      .toArray()
      .then((rows) => {
        if (active) setRemembered(new Set(rows.filter((r) => r.remembered).map((r) => r.phraseId)))
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [collection])

  const mark = useCallback((phraseId: number, on: boolean) => {
    setRemembered((now) => {
      const next = new Set(now)
      if (on) next.add(phraseId)
      else next.delete(phraseId)
      return next
    })
  }, [])

  const record = useCallback(
    (phraseId: number, ok: boolean) => {
      askToPersist()
      undos.current.push({
        phraseId,
        was: remembered.has(phraseId),
        undo: saveResult(collection, phraseId, ok).catch(() => {
          setFailed(true)
          return null
        }),
      })
      mark(phraseId, ok)
    },
    [collection, mark, remembered],
  )

  const undo = useCallback(() => {
    const last = undos.current.pop()
    if (!last) return
    mark(last.phraseId, last.was)
    last.undo.then((run) => run?.()).catch(() => setFailed(true))
  }, [mark])

  return { remembered, record, undo, failed }
}
