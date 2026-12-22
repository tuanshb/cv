import { useCallback, useEffect, useRef, useState } from 'react'

/** 0: đóng, 1: chọn bộ, 2: đang học. */
export type FlashcardLevel = 0 | 1 | 2

const levelOf = (state: unknown): FlashcardLevel => {
  const level = (state as { flashcards?: unknown } | null)?.flashcards
  return level === 1 || level === 2 ? level : 0
}

/** Gắn màn Flashcard với lịch sử trình duyệt, để thao tác quay lại lùi từng màn. */
export function useFlashcardRoute() {
  const [level, setLevel] = useState<FlashcardLevel>(0)
  /** Mở thẳng bộ thẻ gắn sao, từ lối tắt ở trang cá nhân. */
  const [starred, setStarred] = useState(false)
  const leaving = useRef(false)

  useEffect(() => {
    if (levelOf(history.state) > 0) history.replaceState(null, '')
    const onPop = (e: PopStateEvent) => {
      leaving.current = false
      // Chỉ lùi: bấm tiến của trình duyệt không mở lại lượt học đã bỏ.
      setLevel((now) => Math.min(now, levelOf(e.state)) as FlashcardLevel)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const enter = useCallback((next: 1 | 2, onlyStarred = false) => {
    if (leaving.current) return
    history.pushState({ flashcards: next }, '')
    setLevel(next)
    if (next === 1) setStarred(onlyStarred)
  }, [])

  const back = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    history.back()
  }, [])

  return { level, starred, enter, back }
}
