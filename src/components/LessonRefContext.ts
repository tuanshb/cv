import { createContext } from 'react'
import type { LessonRef } from '../lib/clips'

/** Bài mà các nút loa bên trong thuộc về, để tìm đúng gói giọng đọc sẵn. */
export const LessonRefContext = createContext<LessonRef | null>(null)
