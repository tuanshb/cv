import { createContext, useContext } from 'react'
import type { LessonLink } from '../../lib/types'

export interface LessonContextValue {
  links: LessonLink[]
  own: string[]
  onFollow: (id: number) => void
}

export const LessonContext = createContext<LessonContextValue>({
  links: [],
  own: [],
  onFollow: () => undefined,
})

export const useLessonContext = () => useContext(LessonContext)
