import { createContext, useContext } from 'react'
import type { CollectionInfo } from '../lib/types'

/** Bộ đang mở là cụm từ, từ đơn hay ngữ pháp: quyết định cách gọi, kiểu bài học và cách ôn Flashcard. */
export const CollectionContext = createContext<CollectionInfo | null>(null)

export function unitOf(c: CollectionInfo | null): string {
  if (c?.kind === 'words') return 'từ'
  return c?.kind === 'grammar' ? 'chủ điểm' : 'cụm'
}

export function useCollectionKind() {
  const collection = useContext(CollectionContext)
  const unit = unitOf(collection)
  return {
    collection,
    words: collection?.kind === 'words',
    grammar: collection?.kind === 'grammar',
    unit,
    /** Viết hoa chữ đầu, để mở đầu câu. */
    Unit: unit.charAt(0).toUpperCase() + unit.slice(1),
  }
}
