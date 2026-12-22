import { object, parseItems, parseObject, str, TEACHER, text } from './grade'
import { AiError } from './types'

/** Kết quả chấm một câu dịch Việt sang Anh phải dùng từ đích. */
export interface TranslationGrade {
  verdict: 'correct' | 'incorrect'
  usedTargetWord: boolean
  corrected: string
  /** Những đoạn trong `corrected` khác với câu của người học. */
  highlights: string[]
  explanation: string
  sampleAnswer: string
  alsoCorrect: string[]
}

export interface TranslationTask {
  word: string
  meaning: string
  partOfSpeech: string
  promptVi: string
  sample: string
  answer: string
}

const strings = { type: 'array', items: text }
const fields = {
  verdict: { type: 'string', enum: ['correct', 'incorrect'] },
  usedTargetWord: { type: 'boolean' },
  corrected: text,
  highlights: strings,
  explanation: text,
  sampleAnswer: text,
  alsoCorrect: strings,
}

export const TRANSLATE_SCHEMA = object(fields)
export const TRANSLATE_BATCH_SCHEMA = object({
  results: {
    type: 'array',
    items: object({ number: { type: 'integer', description: 'Exercise number' }, ...fields }),
  },
})

const RUBRIC = `- "usedTargetWord": true when the sentence uses the target word, in any inflected form, with the given meaning.
- "verdict": "correct" when the target word is used with the given meaning, the sentence says what the Vietnamese says, and there is no grammar error. Accept any natural wording and tense that fits the Vietnamese, not only the sample answer. Ignore capitalization and final punctuation. Otherwise "incorrect".
- "corrected": the learner's sentence with the smallest changes that make it right and natural and use the target word. Repeat it unchanged when it is already right.
- "highlights": the exact words in "corrected" that differ from the learner's sentence. Empty when nothing changed.
- "explanation": what is right or wrong and why, 1 to 3 sentences.
- "sampleAnswer": one natural model answer that uses the target word.
- "alsoCorrect": 0 to 2 other natural answers that use the target word.`

export const TRANSLATE_SYSTEM = `${TEACHER}
Grade one English translation of a Vietnamese sentence. It must use a target word with a given meaning.
${RUBRIC}`

export const TRANSLATE_BATCH_SYSTEM = `${TEACHER}
Grade several English translations of Vietnamese sentences. Each must use the same target word with the given meaning. Judge each exercise on its own, as if it were the only one.
Return exactly one result per exercise, with "number" set to that exercise's number.
${RUBRIC}`

export function translatePrompt(tasks: TranslationTask[]): string {
  const [first] = tasks
  if (!first) return ''
  return [
    `Target word: ${first.word} (${first.partOfSpeech})`,
    `Meaning to practise (Vietnamese): ${first.meaning}`,
    ...tasks.flatMap((t, i) => [
      ...(tasks.length > 1 ? ['', `Exercise ${i + 1}`] : []),
      `Vietnamese sentence: ${t.promptVi}`,
      `One sample answer: ${t.sample}`,
      `Learner's sentence: ${JSON.stringify(t.answer)}`,
    ]),
  ].join('\n')
}

const list = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : [])

function readTranslation(o: Record<string, unknown>): TranslationGrade {
  if (o.verdict !== 'correct' && o.verdict !== 'incorrect')
    throw new AiError('reply', 'AI trả lời thiếu kết luận.')
  const usedTargetWord = o.usedTargetWord !== false
  return {
    // Bài yêu cầu bắt buộc dùng từ đích, nên thiếu từ thì không thể là đúng.
    verdict: usedTargetWord ? o.verdict : 'incorrect',
    usedTargetWord,
    corrected: str(o.corrected),
    highlights: list(o.highlights),
    explanation: str(o.explanation),
    sampleAnswer: str(o.sampleAnswer),
    alsoCorrect: list(o.alsoCorrect),
  }
}

export const parseTranslation = (reply: string): TranslationGrade => readTranslation(parseObject(reply))
export const parseTranslations = (reply: string, count: number) => parseItems(reply, count, readTranslation)
