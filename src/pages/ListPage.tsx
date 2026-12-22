import { Columns2, Square } from 'lucide-react'
import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react'
import { LessonDialog } from '../components/lesson/LessonDialog'
import { FilterBar } from '../components/FilterBar'
import { Pagination } from '../components/Pagination'
import { PhraseCard } from '../components/PhraseCard'
import { SearchBox } from '../components/SearchBox'
import { useLessonStack } from '../hooks/useLessonStack'
import { useSetting } from '../hooks/useSetting'
import { useStars } from '../hooks/useStars'
import {
  applyFilters,
  facetCounts,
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
}

const isPageSize = (v: unknown): v is number => (PAGE_SIZES as readonly unknown[]).includes(v)
const isColumns = (v: unknown): v is 1 | 2 => v === 1 || v === 2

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
      typeof f.starred === 'boolean'
    )
  }
}

export function ListPage({ collectionId, meta, entries, showIpa }: Props) {
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useSetting(`filters:${collectionId}`, NO_FILTERS, filterGuard(meta))
  const [size, setSize] = useSetting('pageSize', DEFAULT_PAGE_SIZE, isPageSize)
  const [columns, setColumns] = useSetting<1 | 2>('columns', 2, isColumns)
  const [offset, setOffset] = useState(0)
  const { stars, toggle, failed } = useStars(collectionId)
  const listTop = useRef<HTMLDivElement>(null)

  const deferredQuery = useDeferredValue(query)
  const searchable = useMemo(() => toSearchable(entries), [entries])
  const found = useMemo(() => search(searchable, deferredQuery), [searchable, deferredQuery])
  const counts = useMemo(() => facetCounts(found, filters, stars), [found, filters, stars])
  const results = useMemo(() => applyFilters(found, filters, stars), [found, filters, stars])
  const levelLabels = useMemo(() => new Map(meta.levels.map((l) => [l.id, l.label])), [meta])
  const lessonCount = useMemo(() => entries.filter((e) => e.ipaTokens).length, [entries])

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

      {failed && (
        <p role="alert" className="mt-2 rounded-lg bg-[#fde8d7] px-3 py-2 text-sm text-[#8a4a0c]">
          Trình duyệt đang chặn lưu dữ liệu, nên sao sẽ mất khi đóng trang.
        </p>
      )}
      {showIpa && lessonCount < entries.length && (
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
          <strong className="text-navy">{formatNumber(results.length)}</strong> /{' '}
          {formatNumber(entries.length)} cụm phù hợp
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
          <button
            type="button"
            onClick={() => setColumns(columns === 2 ? 1 : 2)}
            className="hidden h-10 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm md:inline-flex"
          >
            {columns === 2 ? (
              <Square className="size-4" aria-hidden="true" />
            ) : (
              <Columns2 className="size-4" aria-hidden="true" />
            )}
            {columns === 2 ? 'Xem 1 cột' : 'Xem 2 cột'}
          </button>
        </div>
      </div>

      {results.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {filters.starred && stars.size === 0
            ? 'Bạn chưa gắn sao cụm nào. Bấm ngôi sao trên thẻ để lưu lại cụm cần ôn.'
            : 'Không tìm thấy cụm nào. Thử từ khoá khác hoặc bỏ bớt bộ lọc.'}
        </p>
      ) : (
        <>
          <div className="mt-3">
            <Pagination info={info} total={results.length} size={size} onPage={goToPage} />
          </div>
          <ul
            className={`my-4 grid grid-cols-1 gap-3 ${
              columns === 2 ? 'md:grid-cols-2' : 'mx-auto max-w-xl'
            }`}
          >
            {results.slice(info.start, info.end).map((entry) => (
              <PhraseCard
                key={entry.id}
                entry={entry}
                levelLabel={levelLabels.get(entry.level) ?? entry.level}
                starred={stars.has(entry.id)}
                showIpa={showIpa}
                onToggleStar={toggle}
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
          onToggleStar={toggle}
          onPush={push}
          onMove={move}
          onBack={back}
          onClose={close}
        />
      )}
    </main>
  )
}
