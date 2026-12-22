import { tokenize } from '../../src/lib/forms'
import type { CollectionInfo } from '../../src/lib/types'
import { wordForms } from '../../src/lib/words'
import { readGrammar } from './grammar'
import { buildFormTable, type ForeignForms, type FormTable } from './links'
import { readCollection, readCollections } from './source'
import { readWords } from './words'

/** Các dạng chữ trỏ tới bài của một bộ. Chỉ gồm mục đã có bài học. */
export function lessonForms({ id, kind }: Pick<CollectionInfo, 'id' | 'kind'>): FormTable {
  if (kind === 'words') {
    const table: FormTable = new Map()
    const { lessons } = readWords(id)
    // Từ nguyên dạng được ưu tiên hơn dạng biến đổi của từ khác.
    for (const l of lessons) table.set(l.word.toLowerCase(), l.id)
    for (const l of lessons) for (const f of wordForms(l)) if (!table.has(f)) table.set(f, l.id)
    return table
  }
  if (kind === 'grammar') {
    const { terms, lessons } = readGrammar(id)
    return new Map(
      lessons.flatMap((l) =>
        (terms[l.id] ?? []).map((term) => [tokenize(term).map((t) => t.text).join(' '), l.id] as const),
      ),
    )
  }
  const src = readCollection(id)
  const written = new Set(src.lessons.map((l) => l.id))
  // Lập bảng cho cả danh mục rồi mới lọc, để tên của cụm chưa có bài không bị cụm khác nhận mất.
  return new Map([...buildFormTable(src.phrases, src.lessons, src.overrides)].filter(([, to]) => written.has(to)))
}

let all: ForeignForms[] | undefined

/** Dạng chữ của mọi bộ khác, để một bài liên kết sang đó. */
export function foreignFor(id: string): ForeignForms[] {
  all ??= readCollections()
    .filter((c) => c.status === 'ready')
    .map((c) => ({ collection: c.id, table: lessonForms(c) }))
  return all.filter((f) => f.collection !== id)
}
