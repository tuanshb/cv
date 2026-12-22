import { ListChecks } from 'lucide-react'
import { useId, useState } from 'react'
import type { Exercise } from '../../hooks/useGrader'
import { useGrammarGrader, type GrammarGrade } from '../../hooks/useGrammarGrader'
import { fullAnswer, TASK_LABELS } from '../../lib/grammar'
import type { GrammarLesson, GrammarTask } from '../../lib/types'
import { AiMessage } from '../ai/AiMessage'
import { SpeakButton } from '../IconButtons'
import { LinkedText } from '../lesson/LinkedText'
import { Toggle } from '../lesson/Practice'
import { Rich } from './Rich'

const VERDICT = {
  correct: { label: 'Đúng', tone: 'bg-green-soft text-green-deep' },
  incorrect: { label: 'Chưa đúng', tone: 'bg-orange-soft text-orange-deep' },
  unsure: { label: 'Khác đáp án gợi ý', tone: 'bg-amber-soft text-amber-deep' },
}

function Result({ grade }: { grade: GrammarGrade }) {
  const { label, tone } = VERDICT[grade.verdict]
  return (
    <div role="status" className="mt-2 text-[15px]">
      <span className={`inline-block rounded-md px-2 text-sm leading-6 font-bold ${tone}`}>{label}</span>
      {grade.verdict === 'unsure' ? (
        <>
          <p className="mt-1">
            Câu của bạn có thể vẫn đúng, nhưng cần AI chấm mới chắc. Hãy so với đáp án gợi ý bên dưới.
          </p>
          <AiMessage error={grade.error} />
        </>
      ) : (
        <>
          {grade.verdict === 'incorrect' && grade.corrected && (
            <p className="mt-1">
              <span className="text-muted">Câu sửa: </span>
              <strong lang="en">{grade.corrected}</strong>
            </p>
          )}
          {grade.explanation && <p className="mt-1">{grade.explanation}</p>}
        </>
      )}
    </div>
  )
}

function Answer({ task, where }: { task: GrammarTask; where: string }) {
  const sample = fullAnswer(task)
  const [first, ...also] = task.answers
  return (
    <div className="mt-2 rounded-lg bg-answer py-1 pr-1 pl-3">
      <div className="flex items-start">
        <p className="min-w-0 flex-1 py-2">
          <span className="block text-sm text-muted">
            Đáp án gợi ý{task.type === 'fill' && first && `: ${first}`}
          </span>
          <strong lang="en">
            <LinkedText text={sample} where={`${where}.answer`} />
          </strong>
        </p>
        <SpeakButton text={sample} />
      </div>
      {also.length > 0 && (
        <p className="pr-2 pb-1 text-[15px]">
          <span className="text-muted">Cũng đúng: </span>
          <span lang="en">{also.join(' · ')}</span>
        </p>
      )}
      <p className="pr-2 pb-2 text-[15px] text-soft">
        <Rich text={task.note} where={`${where}.note`} />
      </p>
    </div>
  )
}

interface ItemProps {
  task: GrammarTask
  index: number
  exercise: Exercise<GrammarGrade>
  onGrade: () => void
}

function Item({ task, index, exercise, onGrade }: ItemProps) {
  const [hint, setHint] = useState(false)
  const [answer, setAnswer] = useState(false)
  const id = useId()
  const { text, setText, busy, grade, error, history } = exercise
  // Bỏ trống mà bấm Kiểm tra thì xem luôn đáp án.
  const submit = () => (text.trim() ? onGrade() : setAnswer(true))
  const field = {
    id,
    lang: 'en',
    maxLength: 500,
    autoCapitalize: task.type === 'fill' ? 'none' : 'sentences',
    autoCorrect: 'off',
    autoComplete: 'off',
    spellCheck: false,
    enterKeyHint: 'send' as const,
    value: text,
    placeholder: task.type === 'fill' ? 'Gõ phần còn thiếu…' : 'Gõ câu tiếng Anh…',
    className:
      'mt-2 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-base placeholder:text-muted',
  }
  return (
    <li className="rounded-xl border border-line p-3.5">
      <label htmlFor={id}>
        <strong className="text-heading">{index + 1}.</strong>{' '}
        <span lang={task.type === 'translate' ? undefined : 'en'}>
          <LinkedText text={task.prompt} where={`practice[${index}].prompt`} />
        </span>
      </label>
      {task.type === 'fill' ? (
        <input
          type="text"
          {...field}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit()
          }}
        />
      ) : (
        <textarea
          rows={2}
          {...field}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            submit()
          }}
        />
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="h-10 rounded-full bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? 'Đang chấm…' : 'Kiểm tra'}
        </button>
        <Toggle open={hint} onClick={() => setHint(!hint)} label="Gợi ý" />
        <Toggle open={answer} onClick={() => setAnswer(!answer)} label="Xem đáp án" />
      </div>
      {error !== null && <AiMessage error={error} />}
      {hint && <p className="mt-2 rounded-lg bg-hint px-3 py-2 text-[15px]">{task.hint}</p>}
      {grade && <Result grade={grade} />}
      {(answer || grade) && <Answer task={task} where={`practice[${index}]`} />}
      {history.length > 0 && (
        <p className="mt-2 text-sm text-muted tabular-nums">
          Đã làm {history.length} lần, đúng {history.filter((e) => e.ok).length} lần
        </p>
      )}
    </li>
  )
}

interface Props {
  collectionId: string
  topic: string
  lesson: GrammarLesson
}

export function GrammarPractice({ collectionId, topic, lesson }: Props) {
  const { exercise, runOne, runAll, all } = useGrammarGrader(collectionId, topic, lesson)
  const items = lesson.practice.map((task, index) => ({ task, index, exercise: exercise(index) }))
  const done = items.filter((x) => x.exercise.history.some((e) => e.ok)).length
  return (
    <div className="mt-3">
      <p className="text-sm text-muted tabular-nums">
        Đã làm đúng {done} / {items.length} câu
      </p>
      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-line">
        <span
          className="block h-full rounded-full bg-(--ipa-on)"
          style={{ width: `${(done / items.length) * 100}%` }}
        />
      </span>
      {(['fill', 'rewrite', 'translate'] as const).map((type) => (
        <section key={type} className="mt-5">
          <h3 className="font-bold text-heading">{TASK_LABELS[type]}</h3>
          <ol className="mt-2 space-y-3">
            {items
              .filter((x) => x.task.type === type)
              .map((x) => (
                <Item key={x.index} {...x} onGrade={() => void runOne(x.index)} />
              ))}
          </ol>
        </section>
      ))}
      <button
        type="button"
        disabled={all.busy || all.waiting === 0}
        onClick={() => void runAll()}
        className="mt-3 inline-flex h-11 items-center gap-1.5 rounded-full bg-navy px-5 text-sm font-semibold text-white disabled:opacity-40"
      >
        <ListChecks className="size-4" aria-hidden="true" />
        {all.busy ? 'Đang chấm…' : `Kiểm tra tất cả${all.waiting > 0 ? ` (${all.waiting})` : ''}`}
      </button>
      {all.error !== null && <AiMessage error={all.error} />}
    </div>
  )
}
