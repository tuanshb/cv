import { ListChecks } from 'lucide-react'
import { useId, useState } from 'react'
import type { Exercise } from '../../hooks/useGrader'
import { usePracticeGrader } from '../../hooks/usePracticeGrader'
import type { Grade } from '../../lib/ai/grade'
import type { Lesson } from '../../lib/types'
import { AiMessage } from '../ai/AiMessage'
import { SpeakButton } from '../IconButtons'
import { GradeButton, GradeResult } from './Grading'
import { TopicLinks } from '../grammar/TopicLinks'
import { LinkedText } from './LinkedText'
import { Section } from './Section'

export function Toggle({ open, onClick, label }: { open: boolean; onClick: () => void; label: string }) {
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

function Answer({ text, topics, where }: { text: string; topics?: number[]; where: string }) {
  return (
    <div className="mt-2 flex items-start rounded-lg bg-answer py-1 pr-1 pl-3">
      <div className="min-w-0 flex-1 py-2">
        <p lang="en">
          <LinkedText text={text} where={where} highlight />
        </p>
        <TopicLinks ids={topics} />
      </div>
      <SpeakButton text={text} />
    </div>
  )
}

const field =
  'mt-2 block w-full resize-y rounded-lg border border-line bg-surface px-3 py-2.5 text-base placeholder:text-muted'

interface RewriteProps {
  item: Lesson['practice']['rewrite'][number]
  index: number
  exercise: Exercise<Grade>
  onGrade: () => void
}

function Rewrite({ item, index, exercise, onGrade }: RewriteProps) {
  const [hint, setHint] = useState(false)
  const [answer, setAnswer] = useState(false)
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
        value={exercise.text}
        onChange={(e) => exercise.setText(e.target.value)}
        placeholder="Viết lại câu của bạn…"
        className={field}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <GradeButton exercise={exercise} onClick={onGrade} />
        <Toggle open={hint} onClick={() => setHint(!hint)} label="Gợi ý" />
        <Toggle open={answer} onClick={() => setAnswer(!answer)} label="Xem đáp án" />
      </div>
      <GradeResult exercise={exercise} />
      {hint && <p className="mt-2 rounded-lg bg-hint px-3 py-2 text-[15px]">{item.hint}</p>}
      {answer && <Answer text={item.sampleAnswer} topics={item.grammarTopics} where={`${where}.sampleAnswer`} />}
    </li>
  )
}

export function Practice({ collectionId, lesson }: { collectionId: string; lesson: Lesson }) {
  const [samples, setSamples] = useState(false)
  const { rewrites, sentence, runOne, runAll, all } = usePracticeGrader(collectionId, lesson)
  const id = useId()
  return (
    <Section
      title="Luyện tập"
      tone="green"
      action={
        <button
          type="button"
          disabled={all.busy || all.waiting === 0}
          onClick={() => void runAll()}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          <ListChecks className="size-4" aria-hidden="true" />
          {all.busy ? 'Đang chấm…' : `Chấm tất cả${all.waiting > 0 ? ` (${all.waiting})` : ''}`}
        </button>
      }
    >
      {all.error !== null && <AiMessage error={all.error} />}
      <div className="mt-2 rounded-xl border border-line p-3.5">
        <h4 className="font-bold text-heading">1. Viết lại câu, dùng “{lesson.phrase}”</h4>
        <ol className="mt-2 space-y-4">
          {rewrites.map(({ item, exercise }, i) => (
            <Rewrite key={i} item={item} index={i} exercise={exercise} onGrade={() => void runOne(i)} />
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
          value={sentence.text}
          onChange={(e) => sentence.setText(e.target.value)}
          placeholder="Đặt một câu của riêng bạn…"
          className={field}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <GradeButton exercise={sentence} onClick={() => void runOne(rewrites.length)} />
          <Toggle open={samples} onClick={() => setSamples(!samples)} label="Xem câu mẫu" />
        </div>
        <GradeResult exercise={sentence} />
        {samples &&
          lesson.practice.sampleSentences.map((s, i) => (
            <Answer key={s} text={s} where={`practice.sampleSentences[${i}]`} />
          ))}
      </div>
    </Section>
  )
}
