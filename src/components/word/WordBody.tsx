import { useMemo, useState } from 'react'
import type { RelatedWord, WordExample, WordLesson, WordSense } from '../../lib/types'
import { meaningPattern, targetPattern } from '../../lib/words'
import { SpeakButton } from '../IconButtons'
import { LinkedText, TermChip } from '../lesson/LinkedText'
import { GrammarNote } from '../lesson/Sentences'
import { Tabs, type Tab } from '../lesson/Tabs'
import { Marked } from './Marked'
import { MeaningPanel } from './MeaningPanel'
import { TranslatePractice } from './TranslatePractice'

const bold = 'font-bold text-ink'
const quote = 'mt-1 border-l-3 border-green-line pl-3'

function Collocation({ example, target, where }: { example: WordExample; target: RegExp; where: string }) {
  return (
    <li>
      <p lang="en" className="text-lg leading-snug text-green-deep">
        <Marked text={example.collocation} pattern={target} className="font-extrabold" where={`${where}.collocation`} />
      </p>
      <p className="text-[15px] text-muted">{example.collocationVi}</p>
      <GrammarNote grammar={example.grammar} where={where} speak={example.en} className={quote}>
        <p lang="en">
          <Marked text={example.en} pattern={target} className={bold} where={`${where}.en`} />
        </p>
        <p className="mt-0.5 text-[15px] text-muted">
          <Marked text={example.vi} pattern={meaningPattern(example.collocationVi)} className="font-semibold text-soft" />
        </p>
      </GrammarNote>
    </li>
  )
}

function Related({ label, items, where }: { label: string; items: RelatedWord[]; where: string }) {
  if (items.length === 0) return null
  return (
    <section className="mt-4">
      <h4 className="font-bold text-heading">{label}</h4>
      <ul className="mt-2 space-y-4">
        {items.map((x, i) => (
          <li key={x.phrase}>
            <TermChip phrase={x.phrase} where={`${where}[${i}].phrase`} />
            <p className="mt-1 text-[15px] text-soft">{x.nuance}</p>
            <div className={`${quote} flex items-start`}>
              <div className="min-w-0 flex-1 py-1.5">
                <p lang="en">
                  <LinkedText text={x.en} where={`${where}[${i}].en`} />
                </p>
                <p className="mt-0.5 text-[15px] text-muted">{x.vi}</p>
              </div>
              <SpeakButton text={x.en} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

const Empty = ({ children }: { children: string }) => <p className="py-8 text-center text-muted">{children}</p>

interface Props {
  collectionId: string
  lesson: WordLesson
  /** Mặt sau Flashcard không có tab Luyện tập. */
  practice?: boolean
}

/** Bài học của một từ: chọn nghĩa, rồi hình và bốn tab của đúng nghĩa đó. */
export function WordBody({ collectionId, lesson, practice = false }: Props) {
  const [current, setCurrent] = useState(0)
  const [tab, setTab] = useState(0)
  const target = useMemo(() => targetPattern(lesson), [lesson])
  const { senses, wordFamily } = lesson

  const tabsOf = (s: WordSense, i: number): Tab[] => [
    {
      label: 'Ví dụ',
      tone: 'blue',
      active: 'bg-navy text-white',
      content: (
        <ul className="mt-3 space-y-5">
          {s.examples.map((x, n) => (
            <Collocation key={x.en} example={x} target={target} where={`senses[${i}].examples[${n}]`} />
          ))}
        </ul>
      ),
    },
    {
      label: 'Giải thích thêm',
      tone: 'orange',
      active: 'bg-orange-deep text-surface',
      content: (
        <>
          {s.extraExplanation.length > 0 ? (
            <ol className="mt-3 space-y-4">
              {s.extraExplanation.map((x, n) => (
                <li key={x.title}>
                  <h4 className="font-bold text-heading">
                    {n + 1}. {x.title}
                  </h4>
                  <p className="mt-0.5">
                    <LinkedText text={x.body} where={`senses[${i}].extraExplanation[${n}].body`} />
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            wordFamily.length === 0 && <Empty>Nghĩa này không có giải thích thêm.</Empty>
          )}
          {wordFamily.length > 0 && (
            <section className="mt-5">
              <h4 className="font-bold text-heading">Họ từ</h4>
              <ul className="mt-2 space-y-2">
                {wordFamily.map((w, n) => (
                  <li key={w.word} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <TermChip phrase={w.word} where={`wordFamily[${n}].word`} />
                    <span className="text-[15px] text-soft">
                      <span className="text-muted">{w.partOfSpeech}:</span> {w.meaningVi}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ),
    },
    {
      label: 'Đồng nghĩa',
      tone: 'violet',
      active: 'bg-violet-deep text-surface',
      content:
        s.synonyms.length + s.antonyms.length > 0 ? (
          <>
            <Related label="Đồng nghĩa" items={s.synonyms} where={`senses[${i}].synonyms`} />
            <Related label="Trái nghĩa" items={s.antonyms} where={`senses[${i}].antonyms`} />
          </>
        ) : (
          <Empty>Nghĩa này chưa có từ đồng nghĩa hay trái nghĩa phù hợp.</Empty>
        ),
    },
    ...(practice
      ? [
          {
            label: 'Luyện tập',
            tone: 'green' as const,
            active: 'bg-green-deep text-surface',
            content: <TranslatePractice collectionId={collectionId} lesson={lesson} sense={s} where={`senses[${i}]`} />,
          },
        ]
      : []),
  ]

  return (
    <div className="text-base leading-relaxed">
      {lesson.pronunciation.stressNote && (
        <p className="mt-2 text-[15px] text-soft">{lesson.pronunciation.stressNote}</p>
      )}
      {senses.length > 1 && (
        <div role="group" aria-label="Chọn nghĩa" className="mt-3 flex flex-wrap gap-2">
          {senses.map((s, i) => (
            <button
              key={s.senseNo}
              type="button"
              aria-pressed={i === current}
              onClick={() => setCurrent(i)}
              className={`min-h-10 rounded-full border px-3.5 py-1.5 text-left text-sm leading-snug ${
                i === current
                  ? 'border-heading bg-tint font-bold text-heading ring-1 ring-heading'
                  : 'border-line bg-surface text-soft'
              }`}
            >
              {s.senseNo}. {s.meaningVi.split(/[,(]/)[0]?.trim()} · {s.partOfSpeech}
            </button>
          ))}
        </div>
      )}
      {/* Nghĩa không chọn chỉ ẩn đi, nên câu đang nhập và kết quả chấm còn nguyên. */}
      {senses.map((s, i) => (
        <div key={s.senseNo} hidden={i !== current}>
          <MeaningPanel collectionId={collectionId} sense={s} count={senses.length} />
          <Tabs label={`Các phần của nghĩa ${s.senseNo}`} tabs={tabsOf(s, i)} current={tab} onSelect={setTab} />
        </div>
      ))}
    </div>
  )
}
