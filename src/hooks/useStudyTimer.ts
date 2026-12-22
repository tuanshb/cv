import { useEffect } from 'react'
import { addStudySeconds } from '../lib/study'

const TICK = 15
/** Không chạm vào máy quá lâu thì coi như đã ngừng học. */
const IDLE = 120_000

/** Cộng thời gian học khi đang mở bài hoặc Flashcard và người học còn thao tác. */
export function useStudyTimer(collection: string, active: boolean): void {
  useEffect(() => {
    if (!active) return
    let touched = Date.now()
    const touch = () => (touched = Date.now())
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    // capture để bắt được cả thao tác cuộn bên trong hộp thoại.
    for (const e of events) document.addEventListener(e, touch, { capture: true, passive: true })
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - touched < IDLE) addStudySeconds(collection, TICK)
    }, TICK * 1000)
    return () => {
      clearInterval(timer)
      for (const e of events) document.removeEventListener(e, touch, { capture: true })
    }
  }, [collection, active])
}
