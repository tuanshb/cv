import { GRAMMAR_SCHEMA, GRAMMAR_SYSTEM, grammarPrompt, parseGrammar, type GrammarVerdict } from '../lib/ai/grammar'
import { askAi } from '../lib/ai/keys'
import { matchesAnswer } from '../lib/grammar'
import type { GrammarLesson } from '../lib/types'
import { useGrader } from './useGrader'

export type GrammarGrade =
  | (GrammarVerdict & { by: 'key' | 'ai' })
  /** Khác đáp án có sẵn mà chưa hỏi được AI, nên chưa biết đúng hay sai. */
  | { verdict: 'unsure'; error: unknown }

/**
 * Mười câu luyện của một chủ điểm. So với đáp án có sẵn trước; chỉ câu viết lại và câu dịch
 * khác đáp án mới cần AI, nên không có key vẫn luyện được.
 */
export function useGrammarGrader(collectionId: string, topic: string, lesson: GrammarLesson) {
  return useGrader<GrammarGrade>({
    collectionId,
    phraseId: lesson.id,
    slots: lesson.practice.map((_, item) => ({ kind: 'grammar', item })),
    ask: async (which, answers) => {
      const items = which.flatMap((index, n) => {
        const task = lesson.practice[index]
        return task ? [{ n, task, answer: answers[n] ?? '' }] : []
      })
      const grades = new Array<GrammarGrade | null>(which.length).fill(null)
      const open = items.filter(({ n, task, answer }) => {
        const ok = matchesAnswer(task, answer)
        if (!ok && task.type !== 'fill') return true
        grades[n] = { verdict: ok ? 'correct' : 'incorrect', corrected: '', explanation: '', by: 'key' }
        return false
      })
      if (open.length === 0) return grades
      const request = { system: GRAMMAR_SYSTEM, prompt: grammarPrompt(topic, open), schema: GRAMMAR_SCHEMA }
      try {
        const found = await askAi('grade', () => request, (reply) => parseGrammar(reply, open.length))
        open.forEach(({ n }, i) => {
          const verdict = found[i]
          if (verdict) grades[n] = { ...verdict, by: 'ai' }
        })
      } catch (error) {
        for (const { n } of open) grades[n] = { verdict: 'unsure', error }
      }
      return grades
    },
    // Chưa chắc đúng sai thì không ghi vào lịch sử.
    result: (grade) => (grade.verdict === 'unsure' ? null : { ok: grade.verdict === 'correct' }),
  })
}
