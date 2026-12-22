import { useRef, useState } from 'react'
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
import { AiError } from '../lib/ai/types'
import type { StudyEvent } from '../lib/db'
import { recordStudy } from '../lib/study'
import type { Lesson } from '../lib/types'
import { useHistory } from './useHistory'

interface Work {
  text: string
  busy: boolean
  grade: Grade | null
  /** Câu ứng với `grade`, để biết bài đã sửa sau khi chấm hay chưa. */
  graded: string | null
  error: unknown
}

const EMPTY: Work = { text: '', busy: false, grade: null, graded: null, error: null }

export interface Exercise {
  text: string
  setText: (text: string) => void
  busy: boolean
  grade: Grade | null
  error: unknown
  history: StudyEvent[]
}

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

/**
 * Bài làm, kết quả và lịch sử điểm của cả phần luyện tập: các câu viết lại rồi tới câu tự đặt.
 * Bài làm giữ riêng với kết quả nên lỗi không làm mất.
 */
export function usePracticeGrader(collectionId: string, lesson: Lesson) {
  const { rewrite } = lesson.practice
  const [works, setWorks] = useState<Work[]>(() => [...rewrite, null].map(() => EMPTY))
  const [allBusy, setAllBusy] = useState(false)
  const [allError, setAllError] = useState<unknown>(null)
  const running = useRef(new Set<number>())
  const history = useHistory(collectionId, lesson.id) ?? []

  const change = (which: number[], next: (index: number) => Partial<Work>) =>
    setWorks((list) => list.map((w, i) => (which.includes(i) ? { ...w, ...next(i) } : w)))

  const kindOf = (index: number) =>
    index < rewrite.length ? { kind: 'rewrite' as const, item: index } : { kind: 'sentence' as const }

  /** Trả về lỗi của cả lần gọi, hoặc null. */
  const run = async (wanted: number[]): Promise<unknown> => {
    // State đổi ở lượt vẽ sau, nên phải chặn bấm trùng bằng ref.
    const which = wanted.filter((i) => !running.current.has(i) && works[i]?.text.trim())
    if (which.length === 0) return null
    const answers = which.map((i) => works[i]?.text.trim() ?? '')
    which.forEach((i) => running.current.add(i))
    change(which, () => ({ busy: true, grade: null, graded: null, error: null }))
    try {
      const grades = await gradeTasks(
        which.map((index, n) => ({
          phrase: lesson.phrase,
          meanings: lesson.meanings.map((m) => m.vi),
          prompt: rewrite[index]?.prompt ?? null,
          sample: rewrite[index]?.sampleAnswer ?? null,
          answer: answers[n] ?? '',
        })),
      )
      change(which, (index) => {
        const n = which.indexOf(index)
        const grade = grades[n] ?? null
        return grade
          ? { grade, graded: answers[n] ?? null }
          : { error: new AiError('reply', 'AI bỏ sót câu này. Hãy chấm lại.') }
      })
      for (const [n, index] of which.entries()) {
        const grade = grades[n]
        if (!grade) continue
        await recordStudy({
          collection: collectionId,
          phraseId: lesson.id,
          ...kindOf(index),
          ok: grade.verdict === 'correct',
          score: grade.score,
          answer: answers[n] ?? '',
        })
      }
      return null
    } catch (e) {
      return e
    } finally {
      which.forEach((i) => running.current.delete(i))
      change(which, () => ({ busy: false }))
    }
  }

  const runOne = async (index: number) => {
    setAllError(null)
    const error = await run([index])
    if (error !== null) change([index], () => ({ error }))
  }

  // Câu đã chấm mà chưa sửa thì không gửi lại, đỡ tốn lượt và không lặp trong lịch sử.
  const waiting = works.flatMap((w, i) => {
    const answer = w.text.trim()
    return answer && !w.busy && answer !== w.graded ? [i] : []
  })
  const runAll = async () => {
    setAllBusy(true)
    setAllError(null)
    setAllError(await run(waiting))
    setAllBusy(false)
  }

  const exercise = (index: number): Exercise => {
    const { text, busy, grade, error } = works[index] ?? EMPTY
    const { kind, item } = { item: undefined, ...kindOf(index) }
    return {
      text,
      setText: (value) => change([index], () => ({ text: value })),
      busy,
      grade,
      error,
      history: history.filter((e) => e.kind === kind && e.item === item),
    }
  }

  return {
    rewrites: rewrite.map((item, i) => ({ item, exercise: exercise(i) })),
    sentence: exercise(rewrite.length),
    /** Chấm riêng một bài; câu tự đặt đứng sau các câu viết lại. */
    runOne,
    all: { busy: allBusy, waiting: waiting.length, error: allError },
    runAll,
  }
}
