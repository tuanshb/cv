import type { WordLessonSource, WordSense } from './types'

/** Từ loại ghi trong bài học và chữ viết tắt tiếng Anh quen dùng trong từ điển. */
export const PARTS_OF_SPEECH: Record<string, string> = {
  'danh từ': 'n',
  'động từ': 'v',
  'tính từ': 'adj',
  'trạng từ': 'adv',
  'đại từ': 'pron',
  'giới từ': 'prep',
  'liên từ': 'conj',
  'từ hạn định': 'det',
  'thán từ': 'interj',
  'số từ': 'num',
  'động từ khuyết thiếu': 'modal v',
  'trợ động từ': 'aux v',
}

/** Các từ loại của một từ, theo thứ tự nghĩa: "(n, v)". */
export function posLabel(senses: Pick<WordSense, 'partOfSpeech'>[]): string {
  const short = senses.flatMap((s) => PARTS_OF_SPEECH[s.partOfSpeech] ?? [])
  return short.length > 0 ? `(${[...new Set(short)].join(', ')})` : ''
}

const VOWEL = /[aeiou]/

/** Các dạng biến đổi có quy tắc của một từ: số nhiều, chia động từ, so sánh. */
function inflect(word: string): string[] {
  const forms = ['', 's', 'es', 'ed', 'd', 'ing', 'er', 'est', "'s"].map((end) => word + end)
  if (word.endsWith('e')) forms.push(...['ing', 'est', 'er'].map((end) => word.slice(0, -1) + end))
  if (/[^aeiou]y$/.test(word))
    forms.push(...['ies', 'ied', 'ier', 'iest'].map((end) => word.slice(0, -1) + end))
  if (word.endsWith('ie')) forms.push(`${word.slice(0, -2)}ying`)
  const last = word.at(-1) ?? ''
  if (!VOWEL.test(last) && VOWEL.test(word.at(-2) ?? ''))
    forms.push(...['ed', 'ing', 'er', 'est'].map((end) => word + last + end))
  return forms
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]")

type Inflected = Pick<WordLessonSource, 'word' | 'forms'>

/** Mọi dạng của một từ, viết thường. */
export const wordForms = ({ word, forms = [] }: Inflected): string[] => [
  ...new Set([...inflect(word.replace(/™/g, '').toLowerCase()), ...forms]),
]

/** Mẫu tìm từ đích trong câu tiếng Anh, kể cả khi từ đã biến đổi. */
export function targetPattern(lesson: Inflected): RegExp {
  const any = wordForms(lesson)
    .sort((a, b) => b.length - a.length)
    .map(escape)
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${any.join('|')})(?![\\p{L}\\p{N}])`, 'giu')
}

export interface Piece {
  text: string
  strong: boolean
}

/** Cắt chuỗi thành các đoạn thường và đoạn khớp mẫu. */
export function split(text: string, pattern: RegExp): Piece[] {
  const out: Piece[] = []
  let at = 0
  for (const m of text.matchAll(pattern)) {
    if (!m[0]) continue
    if (m.index > at) out.push({ text: text.slice(at, m.index), strong: false })
    out.push({ text: m[0], strong: true })
    at = m.index + m[0].length
  }
  if (at < text.length) out.push({ text: text.slice(at), strong: false })
  return out
}

/** Mẫu khớp nguyên văn một trong các đoạn chữ, không phân biệt hoa thường; rỗng thì null. */
export function phrasePattern(phrases: string[]): RegExp | null {
  const list = phrases.map((p) => p.trim()).filter(Boolean)
  if (list.length === 0) return null
  return new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${list
      .sort((a, b) => b.length - a.length)
      .map(escape)
      .join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  )
}

/** Nghĩa của cụm trong bản dịch: "làm hỏng, làm sai" thì tìm từng cách nói. */
export const meaningPattern = (collocationVi: string) => phrasePattern(collocationVi.split(/[,;/]|\(.*?\)/))

/** Mọi câu tiếng Anh có nút loa trong một nghĩa. */
export const senseSentences = (s: WordSense): string[] => [
  ...s.examples.map((x) => x.en),
  ...[...s.synonyms, ...s.antonyms].map((x) => x.en),
  ...s.practice.map((p) => p.sampleAnswer),
]
