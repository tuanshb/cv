import { ArrowUpRight } from 'lucide-react'
import { useGrammarTopics } from '../../hooks/useGrammarTopics'
import { useLessonContext } from '../lesson/context'

function Chips({ ids }: { ids: number[] }) {
  const { onFollow } = useLessonContext()
  const library = useGrammarTopics()
  if (!library) return null
  return (
    <p className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-sm text-muted">Ngữ pháp:</span>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onFollow(id, 'grammar')}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-chip-line bg-chip px-2.5 py-0.5 text-left text-[13px] leading-snug font-semibold text-link"
        >
          {library.entries.find((e) => e.id === id)?.phrase} #{id}
          <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
        </button>
      ))}
    </p>
  )
}

/** Chủ điểm ngữ pháp của một câu, bấm là mở bài. Mặt sau Flashcard không mở bài được nên không hiện. */
export function TopicLinks({ ids }: { ids?: number[] }) {
  const { titleOf } = useLessonContext()
  return ids?.length && titleOf ? <Chips ids={ids} /> : null
}
