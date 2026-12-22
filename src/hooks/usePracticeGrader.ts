import {
  BATCH_SCHEMA,
  BATCH_SYSTEM,
  batchPrompt,
  GRADE_SCHEMA,
  GRADE_SYSTEM,
  parseBatch,
  parseGrade,
  sentencePrompt,
  type Grade,
  type SentenceTask,
} from '../lib/ai/grade'
import { askAi } from '../lib/ai/keys'
import type { Lesson } from '../lib/types'
import { useGrader } from './useGrader'

/** Một bài thì hỏi như thường, nhiều bài thì gộp vào một lần gọi. */
async function gradeTasks(tasks: SentenceTask[]): Promise<(Grade | null)[]> {
  const [first] = tasks
  if (first && tasks.length === 1) {
    const request = { system: GRADE_SYSTEM, prompt: sentencePrompt(first), schema: GRADE_SCHEMA }
    return [await askAi('grade', () => request, parseGrade)]
  }
  const request = { system: BATCH_SYSTEM, prompt: batchPrompt(tasks), schema: BATCH_SCHEMA }
  return askAi('grade', () => request, (reply) => parseBatch(reply, tasks.length))
}

/** Phần luyện tập của một cụm: các câu viết lại rồi tới câu tự đặt. */
export function usePracticeGrader(collectionId: string, lesson: Lesson) {
  const { rewrite } = lesson.practice
  const { exercise, ...rest } = useGrader<Grade>({
    collectionId,
    phraseId: lesson.id,
    slots: [...rewrite.map((_, item) => ({ kind: 'rewrite' as const, item })), { kind: 'sentence' }],
    ask: (which, answers) =>
      gradeTasks(
        which.map((index, n) => ({
          phrase: lesson.phrase,
          meanings: lesson.meanings.map((m) => m.vi),
          prompt: rewrite[index]?.prompt ?? null,
          sample: rewrite[index]?.sampleAnswer ?? null,
          answer: answers[n] ?? '',
        })),
      ),
    result: (grade) => ({ ok: grade.verdict === 'correct', score: grade.score }),
  })
  return {
    rewrites: rewrite.map((item, i) => ({ item, exercise: exercise(i) })),
    /** Câu tự đặt đứng sau các câu viết lại. */
    sentence: exercise(rewrite.length),
    ...rest,
  }
}
