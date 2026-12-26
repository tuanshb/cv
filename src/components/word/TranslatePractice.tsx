import { ListChecks, Mic, Sparkles, Square } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Exercise } from '../../hooks/useGrader'
import { useTranslateGrader } from '../../hooks/useTranslateGrader'
import type { TranslationGrade } from '../../lib/ai/translate'
import { canDictate, dictate } from '../../lib/dictation'
import { stopSpeaking } from '../../lib/speech'
import type { TranslateItem, WordLesson, WordSense } from '../../lib/types'
import { phrasePattern } from '../../lib/words'
import { AiMessage } from '../ai/AiMessage'
import { SpeakButton } from '../IconButtons'
import { LinkedText } from '../lesson/LinkedText'
import { Toggle } from '../lesson/Practice'
import { Marked } from './Marked'
import { TopicLinks } from '../grammar/TopicLinks'

function Answer({ sample, also, topics, where }: { sample: string; also: string[]; topics?: number[]; where: string }) {
  return (
    <div className="mt-2 rounded-lg bg-answer py-1 pr-1 pl-3">
      <div className="flex items-start">
        <p className="min-w-0 flex-1 py-2">
          <span className="block text-sm text-muted">Đáp án gợi ý</span>
          <strong lang="en">
            <LinkedText text={sample} where={where} />
          </strong>
        </p>
        <SpeakButton text={sample} />
      </div>
      {also.length > 0 && (
        <p className="pr-2 pb-2 text-[15px]">
          <span className="text-muted">Cũng đúng: </span>
          <span lang="en">{also.join(' · ')}</span>
        </p>
      )}
      <div className="pr-2 pb-2 empty:hidden">
        <TopicLinks ids={topics} />
      </div>
    </div>
  )
}

function Result({ grade, word }: { grade: TranslationGrade; word: string }) {
  const right = grade.verdict === 'correct'
  return (
    <div role="status" className="mt-2 rounded-lg border border-line px-3 py-2.5 text-[15px]">
      <p>
        <span
          className={`inline-block rounded-md px-2 text-sm leading-6 font-bold ${
            right ? 'bg-green-soft text-green-deep' : 'bg-orange-soft text-orange-deep'
          }`}
        >
          {right ? 'Đúng' : 'Sai'}
        </span>
        {!grade.usedTargetWord && (
          <span className="ml-2">
            Câu chưa dùng <strong lang="en">{word}</strong> ở nghĩa này.
          </span>
        )}
      </p>
      {grade.corrected && !right && (
        <div className="mt-1 flex items-start">
          <p className="min-w-0 flex-1 py-2">
            <span className="text-muted">Câu sửa: </span>
            <span lang="en">
              <Marked
                text={grade.corrected}
                pattern={phrasePattern(grade.highlights)}
                className="rounded-sm bg-amber-soft px-0.5 font-bold text-amber-deep"
              />
            </span>
          </p>
          <SpeakButton text={grade.corrected} />
        </div>
      )}
      <p className="mt-1">{grade.explanation}</p>
    </div>
  )
}

interface ItemProps {
  item: TranslateItem
  /** Đường dẫn của câu trong bài. */
  where: string
  index: number
  word: string
  exercise: Exercise<TranslationGrade>
  onGrade: () => void
}

function Item({ item, where, index, word, exercise, onGrade }: ItemProps) {
  const [hint, setHint] = useState(false)
  const [answer, setAnswer] = useState(false)
  const [listening, setListening] = useState(false)
  const [micError, setMicError] = useState<string | null>(null)
  const stop = useRef<() => void>(undefined)
  const id = useId()
  const { text, setText, busy, grade, error, history } = exercise

  // Rời bài khi đang nghe thì phải tắt micro.
  useEffect(() => () => stop.current?.(), [])

  const submit = () => {
    if (text.trim()) onGrade()
    else setAnswer(true)
  }
  const speakInstead = () => {
    if (listening) {
      stop.current?.()
      return
    }
    stopSpeaking()
    setMicError(null)
    setListening(true)
    stop.current = dictate({
      onText: setText,
      onEnd: (message) => {
        setListening(false)
        setMicError(message)
      },
    })
  }

  return (
    <li className="rounded-xl border border-line p-3.5">
      <label htmlFor={id}>
        <strong className="text-heading">{index + 1}.</strong> {item.promptVi}
      </label>
      <textarea
        id={id}
        rows={2}
        lang="en"
        maxLength={500}
        enterKeyHint="send"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          submit()
        }}
        placeholder="Gõ câu tiếng Anh…"
        className="mt-2 block w-full resize-y rounded-lg border border-line bg-surface px-3 py-2.5 text-base placeholder:text-muted"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-semibold text-white disabled:opacity-40"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {busy ? 'Đang chấm…' : 'Kiểm tra'}
        </button>
        {canDictate() && (
          <button
            type="button"
            aria-pressed={listening}
            onClick={speakInstead}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold ${
              listening ? 'border-number bg-number text-white' : 'border-line bg-surface text-heading'
            }`}
          >
            {listening ? (
              <Square className="size-4 fill-current" aria-hidden="true" />
            ) : (
              <Mic className="size-4" aria-hidden="true" />
            )}
            {listening ? 'Dừng' : 'Nói'}
          </button>
        )}
        <Toggle open={hint} onClick={() => setHint(!hint)} label="Gợi ý" />
        <Toggle open={answer} onClick={() => setAnswer(!answer)} label="Xem đáp án" />
      </div>
      {micError && <p className="mt-2 text-sm text-orange-deep">{micError}</p>}
      {error !== null && <AiMessage error={error} />}
      {grade && <Result grade={grade} word={word} />}
      {hint && <p className="mt-2 rounded-lg bg-hint px-3 py-2 text-[15px]">{item.hint}</p>}
      {(answer || grade) && <Answer sample={item.sampleAnswer} also={item.alsoCorrect} topics={item.grammarTopics} where={`${where}.sampleAnswer`} />}
      {history.length > 0 && (
        <p className="mt-2 text-sm text-muted tabular-nums">
          Đã chấm {history.length} lần, đúng {history.filter((e) => e.ok).length} lần
        </p>
      )}
    </li>
  )
}

interface Props {
  collectionId: string
  lesson: WordLesson
  sense: WordSense
  where: string
}

export function TranslatePractice({ collectionId, lesson, sense, where }: Props) {
  const { exercise, runOne, runAll, all } = useTranslateGrader(collectionId, lesson, sense)
  return (
    <div className="mt-2">
      <p className="text-[15px] text-soft">
        Dịch sang tiếng Anh, dùng <strong lang="en">{lesson.word}</strong> với nghĩa “{sense.meaningVi}”.
      </p>
      <ol className="mt-3 space-y-3">
        {sense.practice.map((item, i) => (
          <Item
            key={item.promptVi}
            item={item}
            where={`${where}.practice[${i}]`}
            index={i}
            word={lesson.word}
            exercise={exercise(i)}
            onGrade={() => void runOne(i)}
          />
        ))}
      </ol>
      <button
        type="button"
        disabled={all.busy || all.waiting === 0}
        onClick={() => void runAll()}
        className="mt-3 inline-flex h-11 items-center gap-1.5 rounded-full bg-navy px-5 text-sm font-semibold text-white disabled:opacity-40"
      >
        <ListChecks className="size-4" aria-hidden="true" />
        {all.busy ? 'Đang chấm…' : `Chấm tất cả${all.waiting > 0 ? ` (${all.waiting})` : ''}`}
      </button>
      {all.error !== null && <AiMessage error={all.error} />}
    </div>
  )
}
