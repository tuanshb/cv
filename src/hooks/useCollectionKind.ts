import { createContext, useContext } from 'react'
import type { CollectionInfo } from '../lib/types'

/** Bộ đang mở là cụm từ hay từ đơn: quyết định cách gọi, kiểu bài học và cách ôn Flashcard. */
export const CollectionContext = createContext<CollectionInfo | null>(null)

export const unitOf = (c: CollectionInfo | null) => (c?.kind === 'words' ? 'từ' : 'cụm')

export function useCollectionKind() {
  const collection = useContext(CollectionContext)
  return { words: collection?.kind === 'words', unit: unitOf(collection) }
}
