import { useRef, useState } from 'react'
import { AiError } from '../lib/ai/types'
import type { StudyEvent, StudyKind } from '../lib/db'
import { recordStudy } from '../lib/study'
import { useHistory } from './useHistory'

interface Work<G> {
  text: string
  busy: boolean
  grade: G | null
  /** Câu ứng với `grade`, để biết bài đã sửa sau khi chấm hay chưa. */
  graded: string | null
  error: unknown
}

export interface Exercise<G> {
  text: string
  setText: (text: string) => void
  busy: boolean
  grade: G | null
  error: unknown
  history: StudyEvent[]
}

interface Options<G> {
  collectionId: string
  phraseId: number
  /** Mỗi bài nhỏ ghi vào lịch sử với loại và thứ tự nào. */
  slots: { kind: StudyKind; item?: number }[]
  /** Chấm một hoặc nhiều bài trong một lần gọi; bài AI bỏ sót thì trả về null. */
  ask: (which: number[], answers: string[]) => Promise<(G | null)[]>
  /** Kết quả ghi vào lịch sử; null thì không ghi. */
  result: (grade: G) => { ok: boolean; score?: number } | null
}

/**
 * Bài làm, kết quả và lịch sử của một phần luyện tập chấm bằng AI.
 * Bài làm giữ riêng với kết quả nên lỗi không làm mất.
 */
export function useGrader<G>({ collectionId, phraseId, slots, ask, result }: Options<G>) {
  const empty: Work<G> = { text: '', busy: false, grade: null, graded: null, error: null }
  const [works, setWorks] = useState<Work<G>[]>(() => slots.map(() => empty))
  const [allBusy, setAllBusy] = useState(false)
  const [allError, setAllError] = useState<unknown>(null)
  const running = useRef(new Set<number>())
  const history = useHistory(collectionId, phraseId) ?? []

  const change = (which: number[], next: (index: number) => Partial<Work<G>>) =>
    setWorks((list) => list.map((w, i) => (which.includes(i) ? { ...w, ...next(i) } : w)))

  /** Trả về lỗi của cả lần gọi, hoặc null. */
  const run = async (wanted: number[]): Promise<unknown> => {
    // State đổi ở lượt vẽ sau, nên phải chặn bấm trùng bằng ref.
    const which = wanted.filter((i) => !running.current.has(i) && works[i]?.text.trim())
    if (which.length === 0) return null
    const answers = which.map((i) => works[i]?.text.trim() ?? '')
    which.forEach((i) => running.current.add(i))
    change(which, () => ({ busy: true, grade: null, graded: null, error: null }))
    try {
      const grades = await ask(which, answers)
      change(which, (index) => {
        const n = which.indexOf(index)
        const grade = grades[n] ?? null
        return grade
          ? { grade, graded: answers[n] ?? null }
          : { error: new AiError('reply', 'AI bỏ sót câu này. Hãy chấm lại.') }
      })
      for (const [n, index] of which.entries()) {
        const grade = grades[n]
        const slot = slots[index]
        const outcome = grade && result(grade)
        if (!outcome || !slot) continue
        await recordStudy({
          collection: collectionId,
          phraseId,
          ...slot,
          ...outcome,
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

  const exercise = (index: number): Exercise<G> => {
    const { text, busy, grade, error } = works[index] ?? empty
    const slot = slots[index]
    return {
      text,
      setText: (value) => change([index], () => ({ text: value })),
      busy,
      grade,
      error,
      history: history.filter((e) => e.kind === slot?.kind && e.item === slot.item),
    }
  }

  return {
    exercise,
    /** Chấm riêng một bài. */
    runOne,
    all: { busy: allBusy, waiting: waiting.length, error: allError },
    runAll,
  }
}
