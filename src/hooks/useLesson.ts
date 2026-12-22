import { useCallback, useEffect, useState } from 'react'
import { loadLesson } from '../lib/data'
import type { CollectionMeta } from '../lib/types'

type State<L> = { kind: 'loading' | 'error' | 'missing' } | { kind: 'ready'; lesson: L }

/** Tải bài học của một cụm. Nơi dùng cần đặt `key` theo cụm để bắt đầu lại từ đầu. */
export function useLesson<L extends { id: number }>(collectionId: string, meta: CollectionMeta, id: number) {
  const [state, setState] = useState<State<L>>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    loadLesson<L>(collectionId, meta, id)
      .then((lesson) => {
        if (live) setState(lesson ? { kind: 'ready', lesson } : { kind: 'missing' })
      })
      .catch(() => {
        if (live) setState({ kind: 'error' })
      })
    return () => {
      live = false
    }
  }, [collectionId, meta, id, attempt])

  const retry = useCallback(() => {
    setState({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, retry }
}
