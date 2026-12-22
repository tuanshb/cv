import type { ReactNode } from 'react'
import { split } from '../../lib/words'
import { Segments } from '../lesson/LinkedText'

interface Props {
  text: string
  pattern: RegExp | null
  className: string
  /** Đường dẫn trường trong bài. Có thì từ và cụm từ đã có bài học mang liên kết. */
  where?: string
}

/** Chữ có phần khớp mẫu được in đậm. */
export function Marked({ text, pattern, className, where = '' }: Props) {
  const render = (part: string): ReactNode =>
    pattern
      ? split(part, pattern).map((p, i) =>
          p.strong ? (
            <strong key={i} className={className}>
              {p.text}
            </strong>
          ) : (
            p.text
          ),
        )
      : part
  return <Segments text={text} where={where} render={render} />
}
