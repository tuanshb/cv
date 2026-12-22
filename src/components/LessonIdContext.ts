import { createContext } from 'react'

/** Cụm mà các nút loa bên trong thuộc về, để tìm đúng gói giọng đọc sẵn. */
export const LessonIdContext = createContext<number | null>(null)
