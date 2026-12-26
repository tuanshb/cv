import { ArrowUpRight, Check, X } from 'lucide-react'
import { useState } from 'react'
import { plain } from '../../lib/grammar'
import type { GrammarLesson, TheoryBlock } from '../../lib/types'
import { SpeakButton } from '../IconButtons'
import { useLessonContext } from '../lesson/context'
import { LinkedText } from '../lesson/LinkedText'
import { GrammarNote } from '../lesson/Sentences'
import { Tabs, type Tab } from '../lesson/Tabs'
import { Figure } from './Figure'
import { GrammarPractice } from './GrammarPractice'
import { TopicProgress } from './TopicProgress'
import { Rich } from './Rich'

function Block({ block, where }: { block: TheoryBlock; where: string }) {
  switch (block.kind) {
    case 'formula':
      return (
        <p className="mt-3 rounded-xl bg-tint px-4 py-3 text-[17px] leading-snug">
          <Rich text={block.text} where={`${where}.text`} />
        </p>
      )
    case 'text':
      return (
        <p className="mt-3">
          <Rich text={block.text} where={`${where}.text`} />
        </p>
      )
    case 'note':
      return (
        <p className="mt-3 rounded-xl bg-green-soft px-4 py-3">
          <Rich text={block.text} where={`${where}.text`} />
        </p>
      )
    case 'example':
      return (
        <div className="mt-2 flex items-start border-l-3 border-green-line pl-3">
          <div className="min-w-0 flex-1 py-1.5">
            <p lang="en">
              <Rich text={block.en} where={`${where}.en`} />
            </p>
            <p className="mt-0.5 text-[15px] text-muted">{block.vi}</p>
          </div>
          <SpeakButton text={plain(block.en)} />
        </div>
      )
    case 'table':
      return (
        // Bảng rộng hơn màn hình thì cuộn riêng, không kéo cả trang.
        <div className="mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-left text-[15px]">
            <thead className="bg-tint">
              <tr>
                {block.head.map((h) => (
                  <th key={h} className="px-3 py-2 font-bold text-heading">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, y) => (
                <tr key={row.join('|')} className="border-t border-line align-top">
                  {row.map((cell, i) => (
                    <td key={i} className="px-3 py-2">
                      <Rich text={cell} where={`${where}.rows[${y}][${i}]`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

/** Từ trong câu ví dụ kèm cấp, bấm là mở bài ở Vocab 5000. */
function VocabChips({ words }: { words: GrammarLesson['examples'][number]['vocab'] }) {
  const { onFollow, titleOf } = useLessonContext()
  if (!words?.length || !titleOf) return null
  return (
    <p className="mt-1.5 flex flex-wrap gap-1.5">
      {words.map((w) => (
        <button
          key={w.id}
          type="button"
          onClick={() => onFollow(w.id, 'vocab-5000')}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-line px-2.5 text-[13px] font-semibold"
        >
          <span lang="en">{w.word}</span>
          <span className="text-green-deep">{w.level}</span>
          <ArrowUpRight className="size-3.5 text-muted" aria-hidden="true" />
        </button>
      ))}
    </p>
  )
}

/** Chủ điểm liên quan, theo tên trong danh mục. */
function Topics({ label, ids }: { label: string; ids: number[] }) {
  const { onFollow, titleOf } = useLessonContext()
  if (ids.length === 0 || !titleOf) return null
  return (
    <p className="mt-1 text-sm text-muted">
      {label}:{' '}
      {ids.map((id, i) => (
        <span key={id}>
          {i > 0 && ' · '}
          <button
            type="button"
            onClick={() => onFollow(id)}
            className="py-1 text-left font-semibold text-link underline decoration-dotted underline-offset-4"
          >
            {titleOf(id)}
          </button>
        </span>
      ))}
    </p>
  )
}

interface Props {
  collectionId: string
  /** Tên tiếng Anh của chủ điểm, để AI biết đang luyện gì. */
  topic: string
  lesson: GrammarLesson
  /** Mặt sau Flashcard không có tab Luyện tập. */
  practice: boolean
}

/** Bài học ngữ pháp: chọn phần lý thuyết, rồi bốn tab. */
export function GrammarBody({ collectionId, topic, lesson, practice }: Props) {
  const [section, setSection] = useState(0)
  const [tab, setTab] = useState(0)

  const tabs: Tab[] = [
    {
      label: 'Lý thuyết',
      tone: 'blue',
      active: 'bg-navy text-white',
      content: lesson.sections.map((s, i) => (
        <section key={s.title} hidden={i !== section} aria-label={s.title}>
          {s.blocks.map((b, n) => (
            <Block key={n} block={b} where={`sections[${i}].blocks[${n}]`} />
          ))}
        </section>
      )),
    },
    {
      label: 'Ví dụ',
      tone: 'green',
      active: 'bg-green-deep text-surface',
      content: (
        <ul className="mt-3 space-y-4">
          {lesson.examples.map((x, i) => (
            <li key={x.en}>
              <GrammarNote
                grammar={x.grammar}
                where={`examples[${i}]`}
                speak={x.en}
                className="border-l-3 border-green-line pl-3"
              >
                <p lang="en" className="font-semibold">
                  <LinkedText text={x.en} where={`examples[${i}].en`} />
                </p>
                <p className="mt-0.5 text-[15px] text-muted">{x.vi}</p>
                <p className="mt-1.5">
                  <span className="rounded-full bg-tint px-2 py-0.5 text-xs font-bold text-heading">#{lesson.id}</span>
                </p>
              </GrammarNote>
              <div className="pl-3.5">
                <VocabChips words={x.vocab} />
              </div>
            </li>
          ))}
        </ul>
      ),
    },
    {
      label: 'Lỗi thường gặp',
      tone: 'orange',
      active: 'bg-orange-deep text-surface',
      content: (
        <>
          <ul className="mt-3 space-y-3">
            {lesson.mistakes.map((m, i) => (
              <li key={m.wrong} className="rounded-xl border border-line p-3">
                <p lang="en" className="flex gap-2 text-soft">
                  <X className="mt-1 size-4 shrink-0 text-own" aria-label="Sai:" />
                  <span>
                    <Rich text={m.wrong} />
                  </span>
                </p>
                <div className="flex items-start">
                  <p lang="en" className="flex min-w-0 flex-1 gap-2 py-2">
                    <Check className="mt-1 size-4 shrink-0 text-green-deep" aria-label="Đúng:" />
                    <span>
                      <Rich text={m.right} where={`mistakes[${i}].right`} />
                    </span>
                  </p>
                  <SpeakButton text={plain(m.right)} />
                </div>
                <p className="text-[15px] text-soft">
                  <Rich text={m.why} where={`mistakes[${i}].why`} />
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-xl bg-green-soft px-4 py-3">
            <strong>Mẹo nhớ: </strong>
            <Rich text={lesson.tip} where="tip" />
          </p>
        </>
      ),
    },
    ...(practice
      ? [
          {
            label: 'Luyện tập',
            tone: 'violet' as const,
            active: 'bg-violet-deep text-surface',
            content: <GrammarPractice collectionId={collectionId} topic={topic} lesson={lesson} />,
          },
        ]
      : []),
  ]

  return (
    <div className="text-base leading-relaxed">
      <p className="mt-2 text-[15px] text-soft">{lesson.goal}</p>
      <Topics label="Nên học trước" ids={lesson.before} />
      <Topics label="Học tiếp" ids={lesson.next} />
      <div role="group" aria-label="Chọn phần lý thuyết" className="mt-3 flex flex-wrap gap-2">
        {lesson.sections.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-pressed={i === section && tab === 0}
            onClick={() => {
              setSection(i)
              setTab(0)
            }}
            className={`min-h-10 rounded-full border px-3.5 py-1.5 text-left text-sm leading-snug ${
              i === section && tab === 0
                ? 'border-heading bg-tint font-bold text-heading ring-1 ring-heading'
                : 'border-line bg-surface text-soft'
            }`}
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </div>
      {lesson.figure && <Figure collectionId={collectionId} figure={lesson.figure} />}
      <Tabs label="Các phần của chủ điểm" tabs={tabs} current={tab} onSelect={setTab} />
      {practice && <TopicProgress collectionId={collectionId} id={lesson.id} />}
    </div>
  )
}
