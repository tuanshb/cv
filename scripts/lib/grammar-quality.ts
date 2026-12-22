import { answerKey, fullAnswer, matchesAnswer, plain } from '../../src/lib/grammar'
import type { GrammarLessonSource } from '../../src/lib/types'
import { checkEnglish, checkTexts, type Finding, type Sentence } from './quality'

/** Bỏ phần gợi ý mở đầu câu trong ngoặc. */
const withoutHint = (prompt: string) => prompt.replace(/\s*\([^)]*\)$/, '')

/** Chữ in đậm không có dấu tiếng Việt là tiếng Anh hoặc mẩu chữ (ies, V-ing), nên coi như trích dẫn. */
const quoteEnglish = (text: string) =>
  text.replace(/\*\*([^*]*)\*\*/g, (_, bold: string) => (/^[\x20-\x7E]*$/.test(bold) ? `“${bold}”` : bold))

export function grammarSentences(l: GrammarLessonSource): Sentence[] {
  return [
    ...l.sections.flatMap((s) =>
      s.blocks.flatMap((b) => (b.kind === 'example' ? [{ at: `phần ${s.title}`, en: plain(b.en) }] : [])),
    ),
    ...l.examples.map((x, i) => ({ at: `ví dụ ${i + 1}`, en: x.en })),
    ...l.mistakes.map((m, i) => ({ at: `câu đúng ${i + 1}`, en: plain(m.right) })),
    ...l.practice.flatMap((p, i) => [
      ...(p.type === 'rewrite' ? [{ at: `đề ${i + 1}`, en: withoutHint(p.prompt) }] : []),
      ...p.answers.map((a) => ({ at: `đáp án ${i + 1}`, en: fullAnswer({ ...p, answers: [a] }) })),
    ]),
  ]
}

const vietnameseTexts = (l: GrammarLessonSource): string[] =>
  [
    l.goal,
    l.tip,
    ...l.sections.flatMap((s) => [
      s.title,
      ...s.blocks.flatMap((b) =>
        b.kind === 'table' ? [...b.head, ...b.rows.flat()] : [b.kind === 'example' ? b.vi : b.text],
      ),
    ]),
    ...l.examples.flatMap((x) => [x.vi, x.grammar.structure, ...x.grammar.points]),
    ...l.mistakes.map((m) => m.why),
    ...l.practice.flatMap((p) => [p.hint, p.note, ...(p.type === 'translate' ? [p.prompt] : [])]),
  ].map(quoteEnglish)

export function checkGrammarQuality(level: string, l: GrammarLessonSource): Finding[] {
  const found: Finding[] = []
  const add = (kind: Finding['level'], message: string) => found.push({ id: l.id, level: kind, message })
  const sentences = grammarSentences(l)
  checkEnglish(sentences, level, add)
  checkTexts(
    vietnameseTexts(l),
    sentences.map((s) => s.en),
    add,
  )
  l.mistakes.forEach((m, i) => {
    if (answerKey(plain(m.wrong)) === answerKey(plain(m.right)))
      add('warn', `lỗi ${i + 1}: câu sai và câu đúng chỉ khác dấu câu hoặc viết hoa: ${m.wrong}`)
  })
  l.practice.forEach((p, i) => {
    if (p.type === 'rewrite' && matchesAnswer(p, withoutHint(p.prompt))) add('error', `đề ${i + 1} trùng đáp án: ${p.prompt}`)
    // Gợi ý không được cho sẵn cả đáp án.
    if (p.type !== 'fill' && p.answers.some((a) => p.hint.includes(a))) add('error', `gợi ý ${i + 1} lộ đáp án`)
    if (new Set(p.answers.map(answerKey)).size !== p.answers.length)
      add('warn', `câu ${i + 1} có đáp án thừa, máy đã coi là một`)
  })
  const fills = l.practice.filter((p) => p.type === 'fill').map((p) => answerKey(p.answers[0] ?? ''))
  if (new Set(fills).size === 1) add('warn', 'bốn câu điền chỗ trống có cùng một đáp án')
  if (l.quality.confidence !== 'high' || l.quality.flags.length > 0)
    add('warn', `người soạn chưa chắc: ${l.quality.flags.join('; ')}`)
  return found
}
