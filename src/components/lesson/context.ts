import { createContext, useContext } from 'react'
import type { LessonLink } from '../../lib/types'

export interface LessonContextValue {
  links: LessonLink[]
  own: string[]
  onFollow: (id: number) => void
  /** Mở bài từ vựng của Vocab 5000. Bỏ trống thì từ chỉ hiện, không bấm được. */
  onWord?: (id: number) => void
  /** Tên một mục khác của bộ, để gọi tên khi liên kết. Bỏ trống thì không hiện liên kết. */
  titleOf?: (id: number) => string
}

export const LessonContext = createContext<LessonContextValue>({
  links: [],
  own: [],
  onFollow: () => undefined,
})

export const useLessonContext = () => useContext(LessonContext)
