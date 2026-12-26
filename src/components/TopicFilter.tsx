import { useGrammarTopics } from '../hooks/useGrammarTopics'
import type { Facet } from '../lib/filter'
import { formatNumber } from '../lib/text'

interface Props {
  value: number | null
  counts: Facet
  onChange: (topic: number | null) => void
}

/** Lọc bài có câu ví dụ dùng một chủ điểm ngữ pháp. */
export function TopicFilter({ value, counts, onChange }: Props) {
  const library = useGrammarTopics()
  if (!library) return null
  return (
    <select
      aria-label="Lọc theo chủ điểm ngữ pháp"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      className={`h-10 w-full max-w-full rounded-full border px-3 text-sm sm:w-96 ${
        value ? 'border-navy bg-navy font-semibold text-white' : 'border-line bg-surface text-ink'
      }`}
    >
      <option value="">Mọi chủ điểm ngữ pháp</option>
      {library.meta.levels.map((level) => (
        <optgroup key={level.id} label={level.label}>
          {library.entries
            .filter((t) => t.level === level.id && (counts.by[t.id] || t.id === value))
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.phrase} ({formatNumber(counts.by[t.id] ?? 0)})
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  )
}
