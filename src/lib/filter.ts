import { fold } from './text'
import type { PhraseEntry } from './types'

export interface Filters {
  level: string | null
  type: string | null
  situation: string | null
  starred: boolean
  /** Id chủ điểm ngữ pháp; bộ lọc lưu từ bản cũ không có trường này. */
  topic?: number | null
}

export const NO_FILTERS: Filters = { level: null, type: null, situation: null, starred: false, topic: null }

export const hasLesson = (e: PhraseEntry): boolean => e.hasLesson ?? e.ipaTokens !== undefined

export interface SearchableEntry {
  entry: PhraseEntry
  haystack: string
}

export function toSearchable(entries: PhraseEntry[]): SearchableEntry[] {
  return entries.map((entry) => ({
    entry,
    // Xuống dòng ngăn các phần để không khớp vắt từ cụm sang nghĩa.
    haystack: [entry.phrase, entry.en ?? '', ...entry.meanings].map(fold).join('\n'),
  }))
}

/** Tìm theo cụm và nghĩa; gõ số thì tìm thêm theo số thứ tự, gồm cả số đã gộp. */
export function search(items: SearchableEntry[], query: string): PhraseEntry[] {
  const q = fold(query)
  if (!q) return items.map((i) => i.entry)
  const id = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null
  return items
    .filter(
      ({ entry, haystack }) =>
        haystack.includes(q) || (id !== null && (entry.id === id || entry.alias_ids.includes(id))),
    )
    .map((i) => i.entry)
}

type Dimension = keyof Filters

function matches(e: PhraseEntry, f: Filters, stars: ReadonlySet<number>, skip?: Dimension) {
  return (
    (skip === 'level' || f.level === null || e.level === f.level) &&
    (skip === 'type' || f.type === null || e.type === f.type) &&
    (skip === 'situation' || f.situation === null || e.situations.includes(f.situation)) &&
    (skip === 'starred' || !f.starred || stars.has(e.id)) &&
    (skip === 'topic' || !f.topic || (e.grammarTopics?.includes(f.topic) ?? false))
  )
}

export function applyFilters(entries: PhraseEntry[], f: Filters, stars: ReadonlySet<number>) {
  return entries.filter((e) => matches(e, f, stars))
}

export interface Facet {
  all: number
  by: Record<string, number>
}

export interface FacetCounts {
  level: Facet
  type: Facet
  situation: Facet
  starred: number
  topic: Facet
}

/** Số đếm mỗi chiều tính theo mọi chiều lọc còn lại, bỏ qua chính chiều đó. */
export function facetCounts(
  entries: PhraseEntry[],
  f: Filters,
  stars: ReadonlySet<number>,
): FacetCounts {
  const facet = (dim: Dimension, keys: (e: PhraseEntry) => string[]): Facet => {
    const result: Facet = { all: 0, by: {} }
    for (const e of entries) {
      if (!matches(e, f, stars, dim)) continue
      result.all++
      for (const k of keys(e)) result.by[k] = (result.by[k] ?? 0) + 1
    }
    return result
  }
  return {
    level: facet('level', (e) => [e.level]),
    type: facet('type', (e) => [e.type]),
    situation: facet('situation', (e) => e.situations),
    starred: entries.filter((e) => stars.has(e.id) && matches(e, f, stars, 'starred')).length,
    topic: facet('topic', (e) => (e.grammarTopics ?? []).map(String)),
  }
}
