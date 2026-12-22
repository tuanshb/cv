import { ArrowUpRight } from 'lucide-react'
import { segment } from '../../lib/segments'
import { useLessonContext } from './context'

interface Props {
  text: string
  /** Đường dẫn trường trong bài, khớp với `links[].where`. */
  where: string
  /** Tô đỏ cụm đang học. */
  highlight?: boolean
}

export function LinkedText({ text, where, highlight }: Props) {
  const { links, own, onFollow } = useLessonContext()
  const here = links.filter((l) => l.where === where)
  return segment(text, here, highlight ? own : []).map((s, i) => {
    const { targetId } = s
    if (targetId !== undefined)
      return (
        <button
          key={i}
          type="button"
          onClick={() => onFollow(targetId)}
          className="inline rounded-sm text-left font-semibold text-link underline decoration-dotted decoration-1 underline-offset-4"
        >
          {s.text}
          <ArrowUpRight className="inline size-3 align-super" aria-hidden="true" />
          <span className="sr-only"> (mở bài học)</span>
        </button>
      )
    if (s.own)
      return (
        <strong key={i} className="font-bold text-own">
          {s.text}
        </strong>
      )
    return s.text
  })
}

/** Cụm liên quan: chip bấm được nếu cụm (hoặc phần chính của nó) có trong danh mục. */
export function TermChip({ phrase, where }: { phrase: string; where: string }) {
  const { links, onFollow } = useLessonContext()
  const link = links.find((l) => l.where === where)
  const chip = 'inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-sm'
  if (!link)
    return (
      <span lang="en" className={`${chip} border-line bg-page`}>
        {phrase}
      </span>
    )
  return (
    <button
      type="button"
      lang="en"
      onClick={() => onFollow(link.targetId)}
      className={`${chip} border-chip-line bg-chip text-left font-semibold text-link`}
    >
      {phrase}
      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (mở bài học)</span>
    </button>
  )
}
