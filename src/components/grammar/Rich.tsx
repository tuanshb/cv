import type { ReactNode } from 'react'
import { plain } from '../../lib/grammar'
import { Segments } from '../lesson/LinkedText'

/** Cắt `**chữ**` thành đoạn thường và đoạn đậm, kèm vị trí trong chuỗi đã bỏ dấu. */
function boldParts(text: string) {
  let end = 0
  return text.split('**').map((part, i) => {
    const start = end
    end += part.length
    return { start, end, bold: i % 2 === 1 }
  })
}

interface Props {
  text: string
  /** Đường dẫn trường trong bài. Có thì từ và cụm từ đã có bài học mang liên kết. */
  where?: string
}

/** Chữ có `**đoạn in đậm**`. */
export function Rich({ text, where = '' }: Props) {
  const parts = boldParts(text)
  const render = (part: string, at: number): ReactNode =>
    parts.map(({ start, end, bold }) => {
      const chunk = part.slice(Math.max(start - at, 0), Math.max(end - at, 0))
      if (!chunk || !bold) return chunk
      return (
        <strong key={start} className="font-bold text-heading">
          {chunk}
        </strong>
      )
    })
  return <Segments text={plain(text)} where={where} render={render} />
}
