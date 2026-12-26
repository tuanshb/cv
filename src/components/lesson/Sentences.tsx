import { Lightbulb } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import type { Example, Grammar, Lesson } from '../../lib/types'
import { TopicLinks } from '../grammar/TopicLinks'
import { SpeakButton } from '../IconButtons'
import { LinkedText } from './LinkedText'

function GrammarPanel({ id, grammar, where }: { id: string; grammar: Grammar; where: string }) {
  return (
    <div
      id={id}
      className="mt-2 rounded-lg border border-l-4 border-hint-line bg-hint px-3 py-2 text-sm leading-relaxed"
    >
      <p className="font-bold">
        <LinkedText text={grammar.structure} where={`${where}.structure`} />
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {grammar.points.map((p, i) => (
          <li key={p}>
            <LinkedText text={p} where={`${where}.points[${i}]`} />
          </li>
        ))}
      </ul>
      <TopicLinks ids={grammar.topics} />
    </div>
  )
}

function BulbButton({ open, panel, onClick }: { open: boolean; panel: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panel}
      aria-label="Giải thích ngữ pháp"
      title="Giải thích ngữ pháp"
      onClick={onClick}
      className={`grid size-11 shrink-0 place-items-center rounded-full text-amber-deep ${open ? 'bg-amber-soft' : ''}`}
    >
      <Lightbulb className="size-5" aria-hidden="true" />
    </button>
  )
}

interface GrammarNoteProps {
  grammar: Grammar
  /** Đường dẫn của câu ví dụ trong bài, ví dụ `examples[0]`. */
  where: string
  /** Câu cho nút loa. */
  speak: string
  className: string
  children: ReactNode
}

/** Câu ví dụ có nút loa và bóng đèn mở phần giải thích ngữ pháp. */
export function GrammarNote({ grammar, where, speak, className, children }: GrammarNoteProps) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  return (
    <div className={className}>
      <div className="flex items-start">
        <div className="min-w-0 flex-1 py-1.5">{children}</div>
        <SpeakButton text={speak} />
        <BulbButton open={open} panel={panel} onClick={() => setOpen(!open)} />
      </div>
      {open && (
        <div className="pr-2.5 pb-2">
          <GrammarPanel id={panel} grammar={grammar} where={`${where}.grammar`} />
        </div>
      )}
    </div>
  )
}

export function ExampleBox({ example, where }: { example: Example; where: string }) {
  return (
    <GrammarNote
      grammar={example.grammar}
      where={where}
      speak={example.en}
      className="mt-2 rounded-xl bg-tint/70 py-1.5 pr-1 pl-3.5"
    >
      <p lang="en" className="font-semibold">
        <LinkedText text={example.en} where={`${where}.en`} />
      </p>
      <p className="mt-0.5 text-[15px] text-muted">{example.vi}</p>
    </GrammarNote>
  )
}

export function Dialogue({ dialogue, index }: { dialogue: Lesson['dialogues'][number]; index: number }) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  const first = dialogue.lines[0]?.speaker
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[15px] text-soft">
          <strong className="text-heading">Hội thoại:</strong> {dialogue.context}
        </p>
        <BulbButton open={open} panel={panel} onClick={() => setOpen(!open)} />
      </div>
      {open && <GrammarPanel id={panel} grammar={dialogue.grammar} where={`dialogues[${index}].grammar`} />}
      {dialogue.lines.map((line, i) => {
        const left = line.speaker === first
        return (
          <div
            key={i}
            className={`mt-2 flex w-fit max-w-[90%] items-start rounded-2xl py-1.5 pr-1 pl-3.5 ${
              left ? 'rounded-bl-sm bg-tint' : 'ml-auto rounded-br-sm bg-bubble'
            }`}
          >
            <div className="min-w-0 py-1">
              <p className="text-xs font-bold text-muted">{line.speaker}</p>
              <p lang="en">
                <LinkedText text={line.en} where={`dialogues[${index}].lines[${i}].en`} highlight />
              </p>
              <p className="mt-0.5 text-sm text-muted">{line.vi}</p>
            </div>
            <SpeakButton text={line.en} />
          </div>
        )
      })}
    </div>
  )
}
