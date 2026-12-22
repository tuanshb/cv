import { useCallback, useEffect, useRef, useState } from 'react'
import type { Library } from '../lib/data'

export interface Visit {
  key: number
  id: number
  /** Danh sách để chuyển cụm trước/sau, chụp lại lúc mở bài. */
  ids: number[]
  /** Chỉ có khi bài thuộc bộ khác với bộ đang mở. */
  library?: Library
}

const depthOf = (state: unknown): number => {
  const depth = (state as { lessonDepth?: unknown } | null)?.lessonDepth
  return typeof depth === 'number' ? depth : 0
}

/**
 * Ngăn xếp bài đang mở, đồng bộ với lịch sử trình duyệt để thao tác quay lại
 * của điện thoại đi đúng từng tầng. Mỗi tầng vẫn được giữ trên trang nên vị trí
 * cuộn và nội dung đang nhập còn nguyên khi quay lại.
 */
export function useLessonStack() {
  const [visits, setVisits] = useState<Visit[]>([])
  const nextKey = useRef(1)
  // Lùi lịch sử là bất đồng bộ; chặn bấm liên tiếp để không lùi quá trang ứng dụng.
  const leaving = useRef(false)

  useEffect(() => {
    // Sau khi tải lại trang, ngăn xếp trống nên bỏ độ sâu cũ còn trong lịch sử.
    if (depthOf(history.state) > 0) history.replaceState(null, '')
    const onPop = (e: PopStateEvent) => {
      leaving.current = false
      const depth = depthOf(e.state)
      setVisits((v) => (depth < v.length ? v.slice(0, depth) : v))
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const push = useCallback(
    (id: number, ids: number[], library?: Library) => {
      if (leaving.current) return
      setVisits([...visits, { key: nextKey.current++, id, ids, library }])
      history.pushState({ lessonDepth: visits.length + 1 }, '')
    },
    [visits],
  )

  const move = useCallback((id: number) => {
    setVisits((v) => {
      const top = v.at(-1)
      return top ? [...v.slice(0, -1), { ...top, id }] : v
    })
  }, [])

  const leave = useCallback((levels: number) => {
    if (leaving.current || levels < 1) return
    leaving.current = true
    history.go(-levels)
  }, [])

  const back = useCallback(() => leave(1), [leave])
  const close = useCallback(() => leave(visits.length), [leave, visits.length])

  return { visits, push, move, back, close }
}
