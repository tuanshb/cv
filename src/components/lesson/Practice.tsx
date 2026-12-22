import { useId, useState } from 'react'
import { useGrader } from '../../hooks/useGrader'
import type { Lesson } from '../../lib/types'
import { SpeakButton } from '../IconButtons'
import { LinkedText } from './LinkedText'

function Toggle({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={`h-10 rounded-full border px-4 text-sm font-semibold text-heading ${
        open ? 'border-navy bg-tint' : 'border-line bg-surface'
      }`}
    >
      {label}
    </button>
  )
}

function Answer({ text, where }: { text: string; where: string }) {
  return (
    <div className="mt-2 flex items-start rounded-lg bg-answer py-1 pr-1 pl-3">
      <p lang="en" className="min-w-0 flex-1 py-2">
        <LinkedText text={text} where={where} highlight />
      </p>
      <SpeakButton text={text} />
    </div>
  )
}

const field =
  'mt-2 block w-full resize-y rounded-lg border border-line bg-surface px-3 py-2.5 text-base placeholder:text-muted'

interface RewriteProps {
  collectionId: string
  lesson: Lesson
  item: Lesson['practice']['rewrite'][number]
  index: number
}

function Rewrite({ collectionId, lesson, item, index }: RewriteProps) {
  const [hint, setHint] = useState(false)
  const [answer, setAnswer] = useState(false)
  const [text, setText] = useState('')
  const grader = useGrader({
    collectionId,
    phraseId: lesson.id,
    kind: 'rewrite',
    item: index,
    task: {
      phrase: lesson.phrase,
      meanings: lesson.meanings.map((m) => m.vi),
      prompt: item.prompt,
      sample: item.sampleAnswer,
      answer: text,
    },
  })
  const id = useId()
  const where = `practice.rewrite[${index}]`
  return (
    <li className="border-t border-line pt-3 first:border-0 first:pt-0">
      <div className="flex items-start">
        <label htmlFor={id} className="min-w-0 flex-1 py-2">
          <strong className="text-heading">Bài {index + 1}:</strong>{' '}
          <span lang="en">
            <LinkedText text={item.prompt} where={`${where}.prompt`} />
          </span>
        </label>
        <SpeakButton text={item.prompt} />
      </div>
      <textarea
        id={id}
        rows={2}
        lang="en"
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Viết lại câu của bạn…"
        className={field}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        {grader.button}
        <Toggle open={hint} onClick={() => setHint(!hint)} label="Gợi ý" />
        <Toggle open={answer} onClick={() => setAnswer(!answer)} label="Xem đáp án" />
      </div>
      {grader.result}
      {hint && <p className="mt-2 rounded-lg bg-hint px-3 py-2 text-[15px]">{item.hint}</p>}
      {answer && <Answer text={item.sampleAnswer} where={`${where}.sampleAnswer`} />}
    </li>
  )
}

export function Practice({ collectionId, lesson }: { collectionId: string; lesson: Lesson }) {
  const [samples, setSamples] = useState(false)
  const [text, setText] = useState('')
  const grader = useGrader({
    collectionId,
    phraseId: lesson.id,
    kind: 'sentence',
    task: {
      phrase: lesson.phrase,
      meanings: lesson.meanings.map((m) => m.vi),
      prompt: null,
      sample: null,
      answer: text,
    },
  })
  const id = useId()
  return (
    <>
      <div className="mt-2 rounded-xl border border-line p-3.5">
        <h4 className="font-bold text-heading">1. Viết lại câu, dùng “{lesson.phrase}”</h4>
        <ol className="mt-2 space-y-4">
          {lesson.practice.rewrite.map((item, i) => (
            <Rewrite key={i} collectionId={collectionId} lesson={lesson} item={item} index={i} />
          ))}
        </ol>
      </div>
      <div className="mt-3 rounded-xl border border-line p-3.5">
        <label htmlFor={id} className="font-bold text-heading">
          2. Tự đặt một câu mới với “{lesson.phrase}”
        </label>
        <p className="mt-1 text-sm text-muted">Gợi ý tình huống: {lesson.situations.join(' · ')}</p>
        <textarea
          id={id}
          rows={2}
          lang="en"
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Đặt một câu của riêng bạn…"
          className={field}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {grader.button}
          <Toggle open={samples} onClick={() => setSamples(!samples)} label="Xem câu mẫu" />
        </div>
        {grader.result}
        {samples &&
          lesson.practice.sampleSentences.map((s, i) => (
            <Answer key={s} text={s} where={`practice.sampleSentences[${i}]`} />
          ))}
      </div>
    </>
  )
}
