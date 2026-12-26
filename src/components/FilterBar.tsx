import { ChevronDown, ChevronUp, Star, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useCollectionKind } from '../hooks/useCollectionKind'
import { NO_FILTERS, type FacetCounts, type Filters } from '../lib/filter'
import { formatNumber } from '../lib/text'
import type { CollectionMeta } from '../lib/types'
import { TopicFilter } from './TopicFilter'

interface PillProps {
  active: boolean
  count: number
  onClick: () => void
  children: ReactNode
}

function Pill({ active, count, onClick, children }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap ${
        active
          ? 'border-navy bg-navy font-semibold text-white'
          : count === 0
            ? 'border-line bg-surface text-muted'
            : 'border-line bg-surface text-ink'
      }`}
    >
      {children}
      <span className={`text-xs tabular-nums ${active ? 'text-white/80' : 'text-muted'}`}>
        {formatNumber(count)}
      </span>
    </button>
  )
}

/** Trên điện thoại mỗi chiều lọc là một hàng vuốt ngang để danh sách không bị đẩy xuống. */
function PillRow({ label, wrap, children }: { label: string; wrap?: boolean; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-2 ${
        wrap ? 'flex-wrap' : 'no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0'
      }`}
    >
      {children}
    </div>
  )
}

const COLLAPSED_SITUATIONS = 3

interface Props {
  meta: CollectionMeta
  filters: Filters
  counts: FacetCounts
  onChange: (filters: Filters) => void
}

export function FilterBar({ meta, filters, counts, onChange }: Props) {
  const [expanded, setExpanded] = useState(false)
  const { words, grammar } = useCollectionKind()
  const topic = grammar ? 'nhóm' : words ? 'chủ đề' : 'tình huống'
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const situations = meta.situations.filter(
    (s, i) => expanded || i < COLLAPSED_SITUATIONS || s === filters.situation,
  )
  const filtering = filters.level || filters.type || filters.situation || filters.starred || filters.topic

  return (
    <div className="mt-3 space-y-2">
      <PillRow label="Cấp độ">
        <Pill active={!filters.level} count={counts.level.all} onClick={() => set({ level: null })}>
          Mọi cấp
        </Pill>
        {meta.levels.map((l) => (
          <Pill
            key={l.id}
            active={filters.level === l.id}
            count={counts.level.by[l.id] ?? 0}
            onClick={() => set({ level: l.id })}
          >
            {l.label}
          </Pill>
        ))}
        <Pill
          active={filters.starred}
          count={counts.starred}
          onClick={() => set({ starred: !filters.starred })}
        >
          <Star className="size-4 fill-current" aria-hidden="true" />
          Đã gắn sao
        </Pill>
      </PillRow>
      {meta.types.length > 0 && (
        <PillRow label="Loại">
          <Pill active={!filters.type} count={counts.type.all} onClick={() => set({ type: null })}>
            Mọi loại
          </Pill>
          {meta.types.map((t) => (
            <Pill
              key={t.id}
              active={filters.type === t.id}
              count={counts.type.by[t.id] ?? 0}
              onClick={() => set({ type: t.id })}
            >
              {t.label}
            </Pill>
          ))}
        </PillRow>
      )}
      <PillRow label={`Lọc theo ${topic}`} wrap={expanded}>
        <Pill
          active={!filters.situation}
          count={counts.situation.all}
          onClick={() => set({ situation: null })}
        >
          Mọi {topic}
        </Pill>
        {situations.map((s) => (
          <Pill
            key={s}
            active={filters.situation === s}
            count={counts.situation.by[s] ?? 0}
            onClick={() => set({ situation: filters.situation === s ? null : s })}
          >
            {s}
          </Pill>
        ))}
      </PillRow>
      {!grammar && <TopicFilter value={filters.topic ?? null} counts={counts.topic} onChange={(topic) => set({ topic })} />}
      <div className="flex flex-wrap gap-x-5">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="inline-flex h-10 items-center gap-1 text-sm font-semibold text-link"
        >
          {expanded ? `Thu gọn ${topic}` : `Xem đủ ${meta.situations.length} ${topic}`}
          {expanded ? (
            <ChevronUp className="size-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="size-4" aria-hidden="true" />
          )}
        </button>
        {filtering && (
          <button
            type="button"
            onClick={() => onChange(NO_FILTERS)}
            className="inline-flex h-10 items-center gap-1 text-sm font-semibold text-link"
          >
            <X className="size-4" aria-hidden="true" />
            Xoá mọi bộ lọc
          </button>
        )}
      </div>
    </div>
  )
}
