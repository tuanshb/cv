import type { Example, Grammar, LessonLink, LessonSource } from '../../src/lib/types'
import { matchForms, tokenize, variantForm } from '../../src/lib/forms'
import type { LinkOverrides, SeedPhrase } from './source'

export type FormTable = Map<string, number>

export function buildFormTable(
  phrases: SeedPhrase[],
  lessons: LessonSource[],
  overrides: LinkOverrides,
): FormTable {
  const table: FormTable = new Map()
  const blocked = new Set(overrides.blockedForms)
  const add = (form: string, id: number) => {
    if (form && !blocked.has(form) && !table.has(form)) table.set(form, id)
  }
  const exact = (p: SeedPhrase) =>
    tokenize(p.phrase)
      .map((t) => t.text)
      .join(' ')
  // Tên cụm nguyên văn được ưu tiên hơn dạng suy ra từ cụm khác.
  for (const p of phrases) {
    const form = exact(p)
    if (matchForms(p.phrase).includes(form)) add(form, p.id)
  }
  for (const p of phrases) for (const form of matchForms(p.phrase)) add(form, p.id)
  for (const [id, forms] of Object.entries(overrides.extraForms))
    for (const form of forms) add(form, Number(id))
  for (const l of lessons) for (const v of l.forms.variants) add(variantForm(v), l.id)
  return table
}

export interface Field {
  where: string
  text: string
  /**
   * `prose`: văn xuôi tiếng Việt, chỉ nhận cụm từ hai từ trở lên để tránh trùng chữ ngẫu nhiên.
   * `term`: tên một cụm liên quan, bộ khác chỉ được liên kết khi trùng cả tên.
   * `grammar`: lời giải thích ngữ pháp, chỉ nhận tên chủ điểm ngữ pháp.
   */
  kind?: 'prose' | 'term' | 'grammar'
}

/** Các dạng chữ trỏ tới bài đã soạn của một bộ khác. */
export interface ForeignForms {
  collection: string
  table: FormTable
}

/** Phần giải thích ngữ pháp dưới một câu ví dụ. */
export const grammarFields = (where: string, g: Grammar): Field[] => [
  { where: `${where}.structure`, text: g.structure, kind: 'grammar' },
  ...g.points.map((text, i): Field => ({ where: `${where}.points[${i}]`, text, kind: 'grammar' })),
]

export function linkableFields(l: LessonSource): Field[] {
  const f: Field[] = []
  const en = (where: string, text: string) => f.push({ where, text })
  const prose = (where: string, text: string | null) => {
    if (text) f.push({ where, text, kind: 'prose' })
  }
  const term = (where: string, text: string) => f.push({ where, text, kind: 'term' })
  const example = (where: string, x: Example) => {
    en(`${where}.en`, x.en)
    f.push(...grammarFields(`${where}.grammar`, x.grammar))
  }
  const e = l.explanation
  prose('explanation.core', e.core)
  e.usagePatterns.forEach((u, i) => {
    prose(`explanation.usagePatterns[${i}].note`, u.note)
    example(`explanation.usagePatterns[${i}].example`, u.example)
  })
  prose('explanation.context', e.context)
  e.nuances.forEach((t, i) => prose(`explanation.nuances[${i}]`, t))
  e.commonMistakes.forEach((t, i) => prose(`explanation.commonMistakes[${i}]`, t))
  e.contrasts.forEach((c, i) => {
    term(`explanation.contrasts[${i}].phrase`, c.phrase)
    prose(`explanation.contrasts[${i}].difference`, c.difference)
  })
  prose('explanation.origin', e.origin)
  l.related.synonyms.forEach((s, i) => term(`related.synonyms[${i}].phrase`, s.phrase))
  l.related.antonyms.forEach((s, i) => term(`related.antonyms[${i}].phrase`, s.phrase))
  l.related.collocations.forEach((s, i) => term(`related.collocations[${i}]`, s))
  l.examples.forEach((x, i) => example(`examples[${i}]`, x))
  l.extraExamples.forEach((x, i) => example(`extraExamples[${i}]`, x))
  l.dialogues.forEach((d, i) => {
    d.lines.forEach((x, j) => en(`dialogues[${i}].lines[${j}].en`, x.en))
    f.push(...grammarFields(`dialogues[${i}].grammar`, d.grammar))
  })
  l.practice.rewrite.forEach((r, i) => {
    en(`practice.rewrite[${i}].prompt`, r.prompt)
    en(`practice.rewrite[${i}].sampleAnswer`, r.sampleAnswer)
  })
  l.practice.sampleSentences.forEach((s, i) => en(`practice.sampleSentences[${i}]`, s))
  return f
}

const MAX_WORDS = 14
export const GRAMMAR = 'grammar'

interface Finder {
  /** Dạng chữ của cùng bộ. Bỏ trống thì chỉ tìm sang bộ khác. */
  table?: FormTable
  foreign: ForeignForms[]
  /**
   * Dạng của chính bài này cũng tham gia so khớp, để phần chữ của nó không bị
   * một cụm ngắn hơn bên trong chiếm mất; chỉ là không tạo liên kết.
   */
  own: ReadonlySet<string>
  ownId: number
}

/** Tìm mọi từ và cụm từ có bài học, cụm dài hơn được ưu tiên. */
export function findLinks(fields: Field[], { table, foreign, own, ownId }: Finder): LessonLink[] {
  const links = new Map<string, LessonLink>()

  for (const { where, text, kind } of fields) {
    const tokens = tokenize(text)
    const target = (form: string, whole: boolean): Pick<LessonLink, 'targetId' | 'collection'> | null => {
      if (own.has(form)) return { targetId: ownId }
      // Hai bộ cùng có một cụm thì ưu tiên bài trong bộ đang học.
      const inside = kind === 'grammar' ? undefined : table?.get(form)
      if (inside !== undefined) return { targetId: inside }
      if (kind === 'term' && !whole) return null
      for (const f of foreign) {
        if (kind === 'grammar' && f.collection !== GRAMMAR) continue
        const id = f.table.get(form)
        if (id !== undefined) return { targetId: id, collection: f.collection }
      }
      return null
    }
    const candidates: ({ from: number; to: number } & Pick<LessonLink, 'targetId' | 'collection'>)[] = []
    for (let from = 0; from < tokens.length; from++) {
      for (let to = from + 1; to <= Math.min(tokens.length, from + MAX_WORDS); to++) {
        const prev = tokens[to - 2]
        const last = tokens[to - 1]
        // Không khớp vắt qua ranh giới câu hay vế câu.
        if (to - from > 1 && prev && last && !/^[\s,]+$/.test(text.slice(prev.end, last.start))) break
        if ((kind === 'prose' || kind === 'grammar') && to - from < 2) continue
        const form = tokens
          .slice(from, to)
          .map((t) => t.text)
          .join(' ')
        const hit = target(form, to - from === tokens.length)
        if (hit) candidates.push({ from, to, ...hit })
      }
    }
    candidates.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from)
    const used = new Set<number>()
    const picked = candidates.filter(({ from, to }) => {
      for (let i = from; i < to; i++) if (used.has(i)) return false
      for (let i = from; i < to; i++) used.add(i)
      return true
    })
    picked.sort((a, b) => a.from - b.from)
    for (const { from, to, targetId, collection } of picked) {
      const first = tokens[from]
      const last = tokens[to - 1]
      if ((targetId === ownId && !collection) || !first || !last) continue
      const phrase = text.slice(first.start, last.end)
      links.set(`${where}|${phrase}`, { phrase, targetId, ...(collection && { collection }), where })
    }
  }
  return [...links.values()]
}

export function computeLinks(lesson: LessonSource, table: FormTable, foreign: ForeignForms[] = []): LessonLink[] {
  const own = new Set([...matchForms(lesson.phrase), ...lesson.forms.variants.map(variantForm)])
  return findLinks(linkableFields(lesson), { table, foreign, own, ownId: lesson.id })
}
