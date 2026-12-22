import { askAi } from '../lib/ai/keys'
import {
  parseTranslation,
  parseTranslations,
  TRANSLATE_BATCH_SCHEMA,
  TRANSLATE_BATCH_SYSTEM,
  TRANSLATE_SCHEMA,
  TRANSLATE_SYSTEM,
  translatePrompt,
  type TranslationGrade,
} from '../lib/ai/translate'
import { practiceItem } from '../lib/progress'
import type { WordLesson, WordSense } from '../lib/types'
import { useGrader } from './useGrader'

/** Ba câu dịch của một nghĩa. */
export function useTranslateGrader(collectionId: string, lesson: WordLesson, sense: WordSense) {
  return useGrader<TranslationGrade>({
    collectionId,
    phraseId: lesson.id,
    slots: sense.practice.map((_, i) => ({ kind: 'translate', item: practiceItem(sense.senseNo, i) })),
    ask: async (which, answers) => {
      const prompt = translatePrompt(
        which.map((index, n) => ({
          word: lesson.word,
          meaning: sense.meaningVi,
          partOfSpeech: sense.partOfSpeech,
          promptVi: sense.practice[index]?.promptVi ?? '',
          sample: sense.practice[index]?.sampleAnswer ?? '',
          answer: answers[n] ?? '',
        })),
      )
      if (which.length === 1) {
        const request = { system: TRANSLATE_SYSTEM, prompt, schema: TRANSLATE_SCHEMA }
        return [await askAi('grade', () => request, parseTranslation)]
      }
      const request = { system: TRANSLATE_BATCH_SYSTEM, prompt, schema: TRANSLATE_BATCH_SCHEMA }
      return askAi('grade', () => request, (reply) => parseTranslations(reply, which.length))
    },
    result: (grade) => ({ ok: grade.verdict === 'correct' }),
  })
}
