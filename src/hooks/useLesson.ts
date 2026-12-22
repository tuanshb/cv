import { useCallback, useEffect, useState } from 'react'
import { loadLesson } from '../lib/data'
import type { CollectionMeta, Lesson } from '../lib/types'

type State = { kind: 'loading' | 'error' | 'missing' } | { kind: 'ready'; lesson: Lesson }

/** Tải bài học của một cụm. Nơi dùng cần đặt `key` theo cụm để bắt đầu lại từ đầu. */
export function useLesson(collectionId: string, meta: CollectionMeta, id: number) {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    loadLesson(collectionId, meta, id)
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
