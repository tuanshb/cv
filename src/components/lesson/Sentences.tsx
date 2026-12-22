import { Lightbulb } from 'lucide-react'
import { useId, useState } from 'react'
import type { Example, Grammar, Lesson } from '../../lib/types'
import { SpeakButton } from '../IconButtons'
import { LinkedText } from './LinkedText'

function GrammarPanel({ id, grammar }: { id: string; grammar: Grammar }) {
  return (
    <div
      id={id}
      className="mt-2 rounded-lg border border-l-4 border-[#e8c87a] bg-[#fff8e8] px-3 py-2 text-sm leading-relaxed"
    >
      <p className="font-bold">{grammar.structure}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {grammar.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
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
      className={`grid size-11 shrink-0 place-items-center rounded-full text-[#8a5f0e] ${open ? 'bg-[#fdf0d5]' : ''}`}
    >
      <Lightbulb className="size-5" aria-hidden="true" />
    </button>
  )
}

export function ExampleBox({ example, where }: { example: Example; where: string }) {
  const [open, setOpen] = useState(false)
  const panel = useId()
  return (
    <div className="mt-2 rounded-xl bg-tint/70 py-1.5 pr-1 pl-3.5">
      <div className="flex items-start">
        <div className="min-w-0 flex-1 py-1.5">
          <p lang="en" className="font-semibold">
            <LinkedText text={example.en} where={where} />
          </p>
          <p className="mt-0.5 text-[15px] text-muted">{example.vi}</p>
        </div>
        <SpeakButton text={example.en} />
        <BulbButton open={open} panel={panel} onClick={() => setOpen(!open)} />
      </div>
      {open && (
        <div className="pr-2.5 pb-2">
          <GrammarPanel id={panel} grammar={example.grammar} />
        </div>
      )}
    </div>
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
          <strong className="text-navy">Hội thoại:</strong> {dialogue.context}
        </p>
        <BulbButton open={open} panel={panel} onClick={() => setOpen(!open)} />
      </div>
      {open && <GrammarPanel id={panel} grammar={dialogue.grammar} />}
      {dialogue.lines.map((line, i) => {
        const left = line.speaker === first
        return (
          <div
            key={i}
            className={`mt-2 flex w-fit max-w-[90%] items-start rounded-2xl py-1.5 pr-1 pl-3.5 ${
              left ? 'rounded-bl-sm bg-tint' : 'ml-auto rounded-br-sm bg-[#dcebfa]'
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
