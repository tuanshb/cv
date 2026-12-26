import { useEffect, useState } from 'react'
import { loadLibrary, type Library } from '../lib/data'

/** Bộ Ngữ pháp, để gọi tên chủ điểm ở bộ khác; null khi chưa tải xong. */
export function useGrammarTopics(): Library | null {
  const [library, setLibrary] = useState<Library | null>(null)
  useEffect(() => {
    let live = true
    loadLibrary('grammar').then(
      (l) => live && setLibrary(l),
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [])
  return library
}
