import { useState, type ReactNode } from 'react'
import type { Lesson } from '../../lib/types'
import { LinkedText, TermChip } from './LinkedText'
import { Practice } from './Practice'
import { Dialogue, ExampleBox } from './Sentences'
import { Tabs, type Tab } from './Tabs'

/** Hàng số nền đỏ cho các nghĩa chính. */
export function MeaningRow({ no, children }: { no: number; children: ReactNode }) {
  return (
    <li className="mt-2 flex items-start gap-3 rounded-xl border border-line bg-page px-3 py-2.5">
      <span className="grid size-6.5 shrink-0 place-items-center rounded-full bg-number text-xs font-bold text-white">
        {no}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  )
}

function Terms({
  label,
  items,
  base,
}: {
  label: string
  items: { phrase: string; note: string }[]
  base: string
}) {
  if (items.length === 0) return null
  return (
    <div className="mt-4">
      <h4 className="font-bold text-heading">{label}</h4>
      <ul className="mt-1.5 space-y-2.5">
        {items.map((t, i) => (
          <li key={t.phrase}>
            <TermChip phrase={t.phrase} where={`${base}[${i}].phrase`} />
            <p className="mt-1 text-[15px] text-soft">
              <LinkedText text={t.note} where={`${base}[${i}].difference`} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface Props {
  lesson: Lesson
  collectionId?: string
  /** Phần luyện phát âm, đặt ở đầu tab Luyện tập. */
  pronunciationPractice?: ReactNode
}

/** Nghĩa chung rồi tới các tab. Có `collectionId` thì kèm phần luyện tập; mặt sau Flashcard không có. */
export function LessonBody({ lesson, collectionId, pronunciationPractice }: Props) {
  const [more, setMore] = useState(false)
  const { explanation: e, related, forms, pronunciation } = lesson
  const withNote = (list: { phrase: string; nuance: string }[]) =>
    list.map((r) => ({ phrase: r.phrase, note: r.nuance }))
  const notes = e.nuances.map((t, i) => ({ t, where: `explanation.nuances[${i}]` }))

  const usage = (
    <>
      <p className="mt-3">
        <LinkedText text={e.core} where="explanation.core" />
      </p>
      {e.origin && (
        <p className="mt-2">
          <strong className="text-heading">Nguồn gốc:</strong>{' '}
          <LinkedText text={e.origin} where="explanation.origin" />
        </p>
      )}
      <div className="mt-3 space-y-1.5 text-[15px] text-soft">
        {pronunciation.stressNote && <p>{pronunciation.stressNote}</p>}
        {forms.variants.length > 0 && (
          <p>
            <strong className="text-heading">Dạng:</strong> {forms.variants.join(' · ')}
          </p>
        )}
        {forms.grammarNote && <p>{forms.grammarNote}</p>}
      </div>
      {e.usagePatterns.map((u, i) => (
        <div key={u.pattern} className="mt-3">
          <p>
            <strong className="text-heading">
              {i + 1}. {u.pattern}
            </strong>
          </p>
          <p className="text-[15px] text-soft">
            <LinkedText text={u.note} where={`explanation.usagePatterns[${i}].note`} />
          </p>
          <ExampleBox example={u.example} where={`explanation.usagePatterns[${i}].example.en`} />
        </div>
      ))}
    </>
  )
  const examples = (
    <>
      {lesson.examples.map((x, i) => (
        <ExampleBox key={x.en} example={x} where={`examples[${i}].en`} />
      ))}
      {more &&
        lesson.extraExamples.map((x, i) => (
          <ExampleBox key={x.en} example={x} where={`extraExamples[${i}].en`} />
        ))}
      <button
        type="button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
        className="mt-3 h-10 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-heading"
      >
        {more ? 'Thu gọn ví dụ' : 'Xem thêm ví dụ 3 câu'}
      </button>
      {lesson.dialogues.map((d, i) => (
        <Dialogue key={i} dialogue={d} index={i} />
      ))}
    </>
  )
  const cautions = (
    <>
      {e.context && (
        <p className="mt-2">
          <LinkedText text={e.context} where="explanation.context" />
        </p>
      )}
      {notes.length > 0 && (
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          {notes.map((n) => (
            <li key={n.where}>
              <LinkedText text={n.t} where={n.where} />
            </li>
          ))}
        </ul>
      )}
      {e.commonMistakes.length > 0 && (
        <>
          <h4 className="mt-4 font-bold text-heading">Lỗi thường gặp</h4>
          <ul className="mt-1.5 list-disc space-y-1.5 pl-5">
            {e.commonMistakes.map((t, i) => (
              <li key={t}>
                <LinkedText text={t} where={`explanation.commonMistakes[${i}]`} />
              </li>
            ))}
          </ul>
        </>
      )}
      <Terms
        label="Dễ nhầm"
        base="explanation.contrasts"
        items={e.contrasts.map((c) => ({ phrase: c.phrase, note: c.difference }))}
      />
    </>
  )
  const relatedTerms = (
    <>
      <Terms label="Đồng nghĩa" base="related.synonyms" items={withNote(related.synonyms)} />
      <Terms label="Trái nghĩa" base="related.antonyms" items={withNote(related.antonyms)} />
      {related.collocations.length > 0 && (
        <div className="mt-4">
          <h4 className="font-bold text-heading">Hay đi kèm</h4>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {related.collocations.map((c, i) => (
              <TermChip key={c} phrase={c} where={`related.collocations[${i}]`} />
            ))}
          </div>
        </div>
      )}
    </>
  )
  const hasRelated =
    related.synonyms.length > 0 || related.antonyms.length > 0 || related.collocations.length > 0
  const tabs: Tab[] = [
    { label: 'Cách dùng', tone: 'blue', content: usage },
    { label: 'Ví dụ', tone: 'green', content: examples },
    { label: 'Lưu ý', tone: 'orange', content: cautions },
    ...(hasRelated ? [{ label: 'Liên quan', tone: 'blue' as const, content: relatedTerms }] : []),
    ...(collectionId !== undefined
      ? [
          {
            label: 'Luyện tập',
            tone: 'green' as const,
            content: (
              <>
                {pronunciationPractice}
                <Practice collectionId={collectionId} lesson={lesson} />
              </>
            ),
          },
        ]
      : []),
  ]

  return (
    <div className="text-base leading-relaxed">
      <ol>
        {lesson.meanings.map((m, i) => (
          <MeaningRow key={m.vi} no={i + 1}>
            <strong>{m.vi}</strong>{' '}
            <span className="ml-1 inline-block rounded-full bg-tint px-2 text-xs leading-5 text-muted">
              {m.register}
            </span>
            {m.note && <p className="text-[15px] text-soft">{m.note}</p>}
          </MeaningRow>
        ))}
      </ol>

      <Tabs label="Các phần của bài học" tabs={tabs} />
    </div>
  )
}
