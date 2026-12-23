import { fold } from '../../src/lib/text'
import type { WordLessonSource } from '../../src/lib/types'
import { meaningPattern, targetPattern } from '../../src/lib/words'
import { checkEnglish, checkTexts, type Finding, type Sentence } from './quality'

// Dựng mẫu tìm từ tốn thời gian, nên mỗi bài chỉ dựng một lần.
const patterns = new WeakMap<WordLessonSource, RegExp>()
const uses = (text: string, l: WordLessonSource) => {
  const pattern = patterns.get(l) ?? targetPattern(l)
  patterns.set(l, pattern)
  pattern.lastIndex = 0
  return pattern.test(text)
}

export function wordSentences(l: WordLessonSource): Sentence[] {
  return l.senses.flatMap((s) => [
    ...s.examples.map((x, i) => ({ at: `nghĩa ${s.senseNo}, ví dụ ${i + 1}`, en: x.en })),
    ...s.synonyms.map((x) => ({ at: `nghĩa ${s.senseNo}, đồng nghĩa ${x.phrase}`, en: x.en })),
    ...s.antonyms.map((x) => ({ at: `nghĩa ${s.senseNo}, trái nghĩa ${x.phrase}`, en: x.en })),
    ...s.practice.flatMap((p, i) =>
      [p.sampleAnswer, ...p.alsoCorrect].map((en) => ({ at: `nghĩa ${s.senseNo}, đáp án ${i + 1}`, en })),
    ),
  ])
}

const vietnameseTexts = (l: WordLessonSource): string[] => [
  l.pronunciation.stressNote ?? '',
  ...l.wordFamily.map((w) => w.meaningVi),
  ...l.senses.flatMap((s) => [
    s.meaningVi,
    s.image.alt,
    ...s.examples.flatMap((x) => [x.collocationVi, x.vi, x.grammar.structure, ...x.grammar.points]),
    ...s.extraExplanation.flatMap((x) => [x.title, x.body]),
    ...[...s.synonyms, ...s.antonyms].flatMap((x) => [x.nuance, x.vi]),
    ...s.practice.flatMap((p) => [p.promptVi, p.hint]),
  ]),
]

export function checkWordQuality(l: WordLessonSource): Finding[] {
  const found: Finding[] = []
  const add = (level: Finding['level'], message: string) => found.push({ id: l.id, level, message })
  for (const s of l.senses) {
    const at = `nghĩa ${s.senseNo}`
    s.examples.forEach((x, i) => {
      if (!uses(x.collocation, l)) add('error', `${at}, cụm ${i + 1} không có từ đích: ${x.collocation}`)
      if (!uses(x.en, l)) add('error', `${at}, ví dụ ${i + 1} không có từ đích: ${x.en}`)
      if (!meaningPattern(x.collocationVi)?.test(x.vi))
        add('warn', `${at}, ví dụ ${i + 1}: bản dịch không chứa "${x.collocationVi}" nên không tô đậm được`)
    })
    s.practice.forEach((p, i) => {
      for (const en of [p.sampleAnswer, ...p.alsoCorrect])
        if (!uses(en, l)) add('error', `${at}, đáp án ${i + 1} không có từ đích: ${en}`)
      if (uses(p.promptVi, l)) add('error', `${at}, đề ${i + 1} đã chứa từ đích: ${p.promptVi}`)
    })
    for (const x of [...s.synonyms, ...s.antonyms])
      if (fold(x.phrase) === fold(l.word)) add('error', `${at}: "${x.phrase}" chính là từ đang học`)
    if (/\b(text|word|letter|sign)s? (that )?(say|read)/i.test(s.image.prompt))
      add('warn', `${at}: mô tả hình có thể sinh ra chữ trong hình`)
  }
  const sentences = wordSentences(l)
  checkEnglish(sentences, l.level, add)
  checkTexts(
    vietnameseTexts(l),
    sentences.map((s) => s.en),
    add,
  )
  if (l.quality.confidence !== 'high' || l.quality.flags.length > 0)
    add('warn', `người soạn chưa chắc: ${l.quality.flags.join('; ')}`)
  return found
}
