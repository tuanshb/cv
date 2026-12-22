import { createContext, useContext } from 'react'
import type { LessonLink } from '../../lib/types'

export interface LessonContextValue {
  links: LessonLink[]
  own: string[]
  /** Mở một bài; `collection` là bộ chứa bài đó, bỏ trống là cùng bộ. */
  onFollow: (id: number, collection?: string) => void
  /** Tên một mục khác của bộ, để gọi tên khi liên kết. Bỏ trống thì không hiện liên kết. */
  titleOf?: (id: number) => string
}

export const LessonContext = createContext<LessonContextValue>({
  links: [],
  own: [],
  onFollow: () => undefined,
})

export const useLessonContext = () => useContext(LessonContext)
