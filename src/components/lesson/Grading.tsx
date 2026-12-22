import { Sparkles } from 'lucide-react'
import type { Exercise } from '../../hooks/useGrader'
import type { Grade, Verdict } from '../../lib/ai/grade'
import { AiMessage } from '../ai/AiMessage'
import { SpeakButton } from '../IconButtons'

const VERDICT: Record<Verdict, { label: string; tone: string }> = {
  correct: { label: 'Đúng', tone: 'bg-green-soft text-green-deep' },
  partial: { label: 'Đúng một phần', tone: 'bg-amber-soft text-amber-deep' },
  incorrect: { label: 'Chưa đúng', tone: 'bg-orange-soft text-orange-deep' },
}

export function GradeButton({ exercise, onClick }: { exercise: Exercise<Grade>; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={exercise.busy || !exercise.text.trim()}
      onClick={onClick}
      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40"
    >
      <Sparkles className="size-4" aria-hidden="true" />
      {exercise.busy ? 'Đang chấm…' : 'Chấm điểm'}
    </button>
  )
}

/** Kết quả chấm gần nhất, lỗi nếu có, và lịch sử điểm của một bài. */
export function GradeResult({ exercise: { grade, error, history } }: { exercise: Exercise<Grade> }) {
  const last = history.at(-1)
  return (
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
}
