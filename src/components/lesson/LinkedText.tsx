import { ArrowUpRight } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { segment } from '../../lib/segments'
import { useLessonContext } from './context'

interface SegmentsProps {
  text: string
  /** Đường dẫn trường trong bài, khớp với `links[].where`. */
  where: string
  /** Các dạng của cụm đang học cần tô đỏ. */
  own?: string[]
  /** Cách hiện phần chữ không phải liên kết; `at` là vị trí của phần đó trong `text`. */
  render: (part: string, at: number) => ReactNode
}

/** Câu chữ có từ và cụm từ mang liên kết ngay tại chỗ, bấm vào là mở bài học. */
export function Segments({ text, where, own, render }: SegmentsProps) {
  const { links, onFollow } = useLessonContext()
  const here = links.filter((l) => l.where === where)
  const parts = segment(text, here, own)
  return parts.map((s, i) => {
    const { link } = s
    if (link)
      return (
        <button
          key={i}
          type="button"
          onClick={() => onFollow(link.targetId, link.collection)}
          className="inline rounded-sm text-left font-semibold text-link underline decoration-dotted decoration-1 underline-offset-4"
        >
          {s.text}
          <span className="sr-only"> (mở bài học)</span>
        </button>
      )
    if (s.own)
      return (
        <strong key={i} className="font-bold text-own">
          {s.text}
        </strong>
      )
    return <Fragment key={i}>{render(s.text, parts.slice(0, i).reduce((n, p) => n + p.text.length, 0))}</Fragment>
  })
}

interface Props {
  text: string
  where: string
  /** Tô đỏ cụm đang học. */
  highlight?: boolean
}

export function LinkedText({ text, where, highlight }: Props) {
  const { own } = useLessonContext()
  return <Segments text={text} where={where} own={highlight ? own : []} render={(part) => part} />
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
      onClick={() => onFollow(link.targetId, link.collection)}
      className={`${chip} border-chip-line bg-chip text-left font-semibold text-link`}
    >
      {phrase}
      <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="sr-only"> (mở bài học)</span>
    </button>
  )
}
