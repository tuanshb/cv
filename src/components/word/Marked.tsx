import { split } from '../../lib/words'

/** Chữ có phần khớp mẫu được in đậm. */
export function Marked({ text, pattern, className }: { text: string; pattern: RegExp | null; className: string }) {
  if (!pattern) return text
  return split(text, pattern).map((p, i) =>
    p.strong ? (
      <strong key={i} className={className}>
        {p.text}
      </strong>
    ) : (
      p.text
    ),
  )
}
