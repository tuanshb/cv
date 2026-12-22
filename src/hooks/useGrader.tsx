import { Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { useHistory } from './useHistory'
import {
  GRADE_SCHEMA,
  GRADE_SYSTEM,
  parseGrade,
  sentencePrompt,
  type Grade,
  type SentenceTask,
  type Verdict,
} from '../lib/ai/grade'
import { askAi } from '../lib/ai/keys'
import { recordStudy } from '../lib/study'
import { AiMessage } from '../components/ai/AiMessage'
import { SpeakButton } from '../components/IconButtons'

const VERDICT: Record<Verdict, { label: string; tone: string }> = {
  correct: { label: 'Đúng', tone: 'bg-green-soft text-green-deep' },
  partial: { label: 'Đúng một phần', tone: 'bg-amber-soft text-amber-deep' },
  incorrect: { label: 'Chưa đúng', tone: 'bg-orange-soft text-orange-deep' },
}

interface Props {
  collectionId: string
  phraseId: number
  kind: 'rewrite' | 'sentence'
  item?: number
  task: SentenceTask
}

/** Nút chấm, kết quả và lịch sử điểm của một bài luyện câu. Bài làm nằm ở ô nhập nên lỗi không làm mất. */
export function useGrader({ collectionId, phraseId, kind, item, task }: Props) {
  const [busy, setBusy] = useState(false)
  const [grade, setGrade] = useState<Grade | null>(null)
  const [error, setError] = useState<unknown>(null)
  const running = useRef(false)
  const history = useHistory(collectionId, phraseId)?.filter((e) => e.kind === kind && e.item === item) ?? []
  const last = history.at(-1)
  const answer = task.answer.trim()

  const run = async () => {
    // State đổi ở lượt vẽ sau, nên phải chặn bấm trùng bằng ref.
    if (running.current || !answer) return
    running.current = true
    setBusy(true)
    setError(null)
    setGrade(null)
    try {
      const request = {
        system: GRADE_SYSTEM,
        prompt: sentencePrompt({ ...task, answer }),
        schema: GRADE_SCHEMA,
      }
      const result = await askAi('grade', () => request, parseGrade)
      setGrade(result)
      await recordStudy({
        collection: collectionId,
        phraseId,
        kind,
        ...(item !== undefined && { item }),
        ok: result.verdict === 'correct',
        score: result.score,
        answer,
      })
    } catch (e) {
      setError(e)
    }
    running.current = false
    setBusy(false)
  }

  const button = (
    <button
      type="button"
      disabled={busy || !answer}
      onClick={() => void run()}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40"
    >
      <Sparkles className="size-4" aria-hidden="true" />
      {busy ? 'Đang chấm…' : 'Chấm điểm'}
    </button>
  )
  const result = (
    <>
      {error !== null && <AiMessage error={error} />}
      {grade && (
        <div role="status" className="mt-2 rounded-lg border border-line px-3 py-2.5 text-[15px]">
          <p className="flex items-center gap-2">
            <span className={`rounded-md px-2 text-sm leading-6 font-bold ${VERDICT[grade.verdict].tone}`}>
              {VERDICT[grade.verdict].label}
            </span>
            <strong className="tabular-nums">{grade.score}/100</strong>
          </p>
          {grade.corrected && (
            <div className="mt-1 flex items-start">
              <p className="min-w-0 flex-1 py-2">
                <span className="text-muted">Câu sửa: </span>
                <strong lang="en">{grade.corrected}</strong>
              </p>
              <SpeakButton text={grade.corrected} />
            </div>
          )}
          <p>{grade.explanation}</p>
          {grade.tips.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-soft">
              {grade.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {last && (
        <p className="mt-2 text-sm text-muted tabular-nums">
          Đã chấm {history.length} lần · gần nhất {last.score ?? 0} · cao nhất{' '}
          {Math.max(...history.map((e) => e.score ?? 0))}
        </p>
      )}
    </>
  )
  return { button, result }
}
