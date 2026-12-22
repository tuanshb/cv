import type { LessonLink } from './types'
import { matchForms, tokenize, variantForm } from './forms'
import { fold } from './text'

type Target = Pick<LessonLink, 'phrase' | 'targetId' | 'collection'>

export interface Segment {
  text: string
  link?: Target
  /** Đoạn là chính cụm đang học. */
  own?: boolean
}

/** Các dạng chữ của cụm đang học, gồm biến thể ghi tường minh trong bài. */
export function ownForms(phrase: string, variants: string[]): string[] {
  return [...new Set([...matchForms(phrase), ...variants.map(variantForm)])].filter(Boolean)
}

/** Cắt câu thành các đoạn chữ thường, liên kết và cụm đang học. */
export function segment(
  text: string,
  links: Target[],
  own: string[] = [],
): Segment[] {
  const tokens = tokenize(text)
  const marks: (Omit<Segment, 'text'> & { from: number; to: number })[] = []
  const targets = [
    // Liên kết được tính theo đúng hoa/thường trong câu, nên so nguyên văn.
    ...links.map((l) => ({ words: tokenize(l.phrase), exact: l.phrase, link: l })),
    ...own.map((form) => ({ words: tokenize(form), exact: null, own: true })),
  ].sort((a, b) => b.words.length - a.words.length)

  for (const { words, exact, ...kind } of targets) {
    for (let i = 0; words.length > 0 && i + words.length <= tokens.length; i++) {
      const start = tokens[i]?.start ?? 0
      const end = tokens[i + words.length - 1]?.end ?? 0
      const hit = exact
        ? text.slice(start, end) === exact
        : words.every((w, j) => fold(w.text) === tokens[i + j]?.text)
      if (hit && marks.every((m) => end <= m.from || start >= m.to))
        marks.push({ from: start, to: end, ...kind })
    }
  }

  marks.sort((a, b) => a.from - b.from)
  const out: Segment[] = []
  let at = 0
  for (const { from, to, ...kind } of marks) {
    if (from > at) out.push({ text: text.slice(at, from) })
    out.push({ text: text.slice(from, to), ...kind })
    at = to
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}
