import { Eye, EyeOff } from 'lucide-react'
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react'
import { LessonDialog } from '../components/lesson/LessonDialog'
import { FilterBar } from '../components/FilterBar'
import { Pagination } from '../components/Pagination'
import { PhraseCard } from '../components/PhraseCard'
import { SearchBox } from '../components/SearchBox'
import { useCollectionKind } from '../hooks/useCollectionKind'
import { useLessonStack } from '../hooks/useLessonStack'
import { useSetting } from '../hooks/useSetting'
import {
  applyFilters,
  facetCounts,
  hasLesson,
  NO_FILTERS,
  search,
  toSearchable,
  type Filters,
} from '../lib/filter'
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, pageInfo } from '../lib/pagination'
import { formatNumber } from '../lib/text'
import type { CollectionMeta, PhraseEntry } from '../lib/types'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  showIpa: boolean
  stars: ReadonlySet<number>
  onToggleStar: (id: number) => void
}

const isPageSize = (v: unknown): v is number => (PAGE_SIZES as readonly unknown[]).includes(v)
const COLUMNS = [1, 2, 3] as const
type Columns = (typeof COLUMNS)[number]
const isColumns = (v: unknown): v is Columns => (COLUMNS as readonly unknown[]).includes(v)
const GRID: Record<Columns, string> = {
  1: 'mx-auto max-w-xl',
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-2 lg:grid-cols-3',
}
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

/** Bộ lọc đã lưu có thể trỏ tới nhãn không còn trong dữ liệu mới. */
function filterGuard(meta: CollectionMeta) {
  const oneOf = (v: unknown, ids: string[]) => v === null || ids.includes(v as string)
  return (v: unknown): v is Filters => {
    if (typeof v !== 'object' || v === null) return false
    const f = v as Record<string, unknown>
    return (
      oneOf(f.level, meta.levels.map((l) => l.id)) &&
      oneOf(f.type, meta.types.map((t) => t.id)) &&
      oneOf(f.situation, meta.situations) &&
      typeof f.starred === 'boolean' &&
      (f.topic === undefined || f.topic === null || Number.isInteger(f.topic))
    )
  }
}

export function ListPage({ collectionId, meta, entries, showIpa, stars, onToggleStar }: Props) {
  const { words, grammar, unit } = useCollectionKind()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useSetting(`filters:${collectionId}`, NO_FILTERS, filterGuard(meta))
  const [size, setSize] = useSetting(
    words ? `pageSize:${collectionId}` : 'pageSize',
    words ? 10 : DEFAULT_PAGE_SIZE,
    isPageSize,
  )
  const [columns, setColumns] = useSetting<Columns>('columns', 2, isColumns)
  const [hideMeaning, setHideMeaning] = useSetting('hideMeaning', false, isBoolean)
  const [offset, setOffset] = useState(0)
  const listTop = useRef<HTMLDivElement>(null)

  const deferredQuery = useDeferredValue(query)
  const searchable = useMemo(() => toSearchable(entries), [entries])
  const found = useMemo(() => search(searchable, deferredQuery), [searchable, deferredQuery])
  const counts = useMemo(() => facetCounts(found, filters, stars), [found, filters, stars])
  const results = useMemo(() => applyFilters(found, filters, stars), [found, filters, stars])
  const levelLabels = useMemo(() => new Map(meta.levels.map((l) => [l.id, l.label])), [meta])
  const lessonCount = useMemo(() => entries.filter(hasLesson).length, [entries])

  const { visits, push, move, back, close } = useLessonStack()
  const open = useCallback((id: number) => push(id, results.map((e) => e.id)), [push, results])

  const info = pageInfo(results.length, offset, size)
  const goToPage = useCallback(
    (page: number) => {
      setOffset(page * size)
      listTop.current?.scrollIntoView({ block: 'start' })
    },
    [size],
  )

  return (
    <main className="mx-auto max-w-5xl px-4 pt-4 pb-10">
      <SearchBox
        value={query}
        onChange={(q) => {
          setQuery(q)
          setOffset(0)
        }}
      />
      <FilterBar
        meta={meta}
        filters={filters}
        counts={counts}
        onChange={(f) => {
          setFilters(f)
          setOffset(0)
        }}
      />

      {!words && !grammar && showIpa && lessonCount < entries.length && (
        <p className="mt-2 text-sm text-muted">
          Mới có IPA cho {formatNumber(lessonCount)} / {formatNumber(entries.length)} cụm. Các cụm khác
          sẽ có khi biên soạn xong bài học.
        </p>
      )}

      <div
        ref={listTop}
        className="mt-2 flex scroll-mt-[calc(4rem+env(safe-area-inset-top))] flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <p role="status" className="text-sm text-soft tabular-nums">
          <strong className="text-heading">{formatNumber(results.length)}</strong> /{' '}
          {formatNumber(entries.length)} {unit} phù hợp
        </p>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-soft">
            Số thẻ
            <select
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="h-10 rounded-full border border-line bg-surface px-2.5 text-base text-ink"
            >
              {PAGE_SIZES.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="hidden items-center gap-2 text-sm text-soft md:flex">
            Cột
            <select
              value={columns}
              onChange={(e) => setColumns(Number(e.target.value) as Columns)}
              className="h-10 rounded-full border border-line bg-surface px-2.5 text-base text-ink"
            >
              {COLUMNS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {!grammar && (
          <button
            type="button"
            aria-pressed={hideMeaning}
            onClick={() => setHideMeaning(!hideMeaning)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm ${
              hideMeaning ? 'border-navy bg-navy font-semibold text-white' : 'border-line bg-surface'
            }`}
          >
            {hideMeaning ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
            Che nghĩa
          </button>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {filters.starred && stars.size === 0
            ? `Bạn chưa gắn sao ${unit} nào. Bấm ngôi sao trên thẻ để lưu lại ${unit} cần ôn.`
            : `Không tìm thấy ${unit} nào. Thử từ khoá khác hoặc bỏ bớt bộ lọc.`}
        </p>
      ) : (
        <>
          <div className="mt-3">
            <Pagination info={info} total={results.length} size={size} onPage={goToPage} />
          </div>
          <ul
            className={`my-4 grid grid-cols-1 gap-3 ${
              GRID[columns]
            }`}
          >
            {results.slice(info.start, info.end).map((entry) => (
              <PhraseCard
                // Bật lại Che nghĩa thì mọi thẻ đã mở cũng được che lại.
                key={`${entry.id}:${hideMeaning}`}
                entry={entry}
                levelLabel={levelLabels.get(entry.level) ?? entry.level}
                starred={stars.has(entry.id)}
                showIpa={showIpa}
                hideMeaning={hideMeaning && !grammar}
                onToggleStar={onToggleStar}
                onOpen={open}
              />
            ))}
          </ul>
          <Pagination info={info} total={results.length} size={size} onPage={goToPage} />
        </>
      )}
      {visits.length > 0 && (
        <LessonDialog
          collectionId={collectionId}
          meta={meta}
          entries={entries}
          visits={visits}
          stars={stars}
          onToggleStar={onToggleStar}
          onPush={push}
          onMove={move}
          onBack={back}
          onClose={close}
        />
      )}
    </main>
  )
}
