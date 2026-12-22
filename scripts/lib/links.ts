import type { LessonLink, LessonSource } from '../../src/lib/types'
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

interface Field {
  where: string
  text: string
  /** Văn xuôi tiếng Việt chỉ nhận cụm từ hai từ trở lên để tránh trùng chữ ngẫu nhiên. */
  prose?: boolean
}

export function linkableFields(l: LessonSource): Field[] {
  const f: Field[] = []
  const en = (where: string, text: string) => f.push({ where, text })
  const prose = (where: string, text: string | null) => {
    if (text) f.push({ where, text, prose: true })
  }
  const e = l.explanation
  prose('explanation.core', e.core)
  e.usagePatterns.forEach((u, i) => {
    prose(`explanation.usagePatterns[${i}].note`, u.note)
    en(`explanation.usagePatterns[${i}].example.en`, u.example.en)
  })
  prose('explanation.context', e.context)
  e.nuances.forEach((t, i) => prose(`explanation.nuances[${i}]`, t))
  e.commonMistakes.forEach((t, i) => prose(`explanation.commonMistakes[${i}]`, t))
  e.contrasts.forEach((c, i) => {
    en(`explanation.contrasts[${i}].phrase`, c.phrase)
    prose(`explanation.contrasts[${i}].difference`, c.difference)
  })
  prose('explanation.origin', e.origin)
  l.related.synonyms.forEach((s, i) => en(`related.synonyms[${i}].phrase`, s.phrase))
  l.related.antonyms.forEach((s, i) => en(`related.antonyms[${i}].phrase`, s.phrase))
  l.related.collocations.forEach((s, i) => en(`related.collocations[${i}]`, s))
  l.examples.forEach((x, i) => en(`examples[${i}].en`, x.en))
  l.extraExamples.forEach((x, i) => en(`extraExamples[${i}].en`, x.en))
  l.dialogues.forEach((d, i) =>
    d.lines.forEach((x, j) => en(`dialogues[${i}].lines[${j}].en`, x.en)),
  )
  l.practice.rewrite.forEach((r, i) => {
    en(`practice.rewrite[${i}].prompt`, r.prompt)
    en(`practice.rewrite[${i}].sampleAnswer`, r.sampleAnswer)
  })
  l.practice.sampleSentences.forEach((s, i) => en(`practice.sampleSentences[${i}]`, s))
  return f
}

const MAX_WORDS = 14

export function computeLinks(lesson: LessonSource, table: FormTable): LessonLink[] {
  // Dạng của chính bài này cũng tham gia so khớp, để phần chữ của nó không bị
  // một cụm ngắn hơn bên trong chiếm mất; chỉ là không tạo liên kết.
  const own = new Set([...matchForms(lesson.phrase), ...lesson.forms.variants.map(variantForm)])
  const links = new Map<string, LessonLink>()

  for (const { where, text, prose } of linkableFields(lesson)) {
    const tokens = tokenize(text)
    const candidates: { from: number; to: number; id: number }[] = []
    for (let from = 0; from < tokens.length; from++) {
      for (let to = from + 1; to <= Math.min(tokens.length, from + MAX_WORDS); to++) {
        const prev = tokens[to - 2]
        const last = tokens[to - 1]
        // Không khớp vắt qua ranh giới câu hay vế câu.
        if (to - from > 1 && prev && last && !/^[\s,]+$/.test(text.slice(prev.end, last.start))) break
        if (prose && to - from < 2) continue
        const form = tokens
          .slice(from, to)
          .map((t) => t.text)
          .join(' ')
        const id = own.has(form) ? lesson.id : table.get(form)
        if (id !== undefined) candidates.push({ from, to, id })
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
    for (const { from, to, id } of picked) {
      const first = tokens[from]
      const last = tokens[to - 1]
      if (id === lesson.id || !first || !last) continue
      const phrase = text.slice(first.start, last.end)
      links.set(`${where}|${phrase}`, { phrase, targetId: id, where })
    }
  }
  return [...links.values()]
}
