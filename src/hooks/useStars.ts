import { useCallback, useEffect, useState } from 'react'
import { db } from '../lib/db'

const starKey = (collection: string, id: number) => `${collection}:${id}`

/** Sao của một bộ. Giao diện đổi ngay, IndexedDB ghi theo sau. */
export function useStars(collection: string) {
  const [stars, setStars] = useState<ReadonlySet<number>>(new Set())
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    db.stars
      .where('collection')
      .equals(collection)
      .toArray()
      .then((rows) => {
        if (active) setStars((now) => new Set([...now, ...rows.map((r) => r.phraseId)]))
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [collection])

  const toggle = useCallback(
    (phraseId: number) => {
      const on = !stars.has(phraseId)
      const next = new Set(stars)
      if (on) next.add(phraseId)
      else next.delete(phraseId)
      setStars(next)
      const key = starKey(collection, phraseId)
      const write = on
        ? db.stars.put({ key, collection, phraseId, starredAt: Date.now() })
        : db.stars.delete(key)
      Promise.resolve(write).catch(() => setFailed(true))
    },
    [collection, stars],
  )

  return { stars, toggle, failed }
}
