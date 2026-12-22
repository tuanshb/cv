import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { PageInfo } from '../lib/pagination'
import { formatNumber } from '../lib/text'

interface Props {
  info: PageInfo
  total: number
  size: number
  onPage: (page: number) => void
}

const button =
  'grid size-11 place-items-center rounded-full border border-line bg-surface text-heading disabled:opacity-40'

export function Pagination({ info, total, size, onPage }: Props) {
  if (info.pageCount <= 1) return null
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-2">
      <button
        type="button"
        aria-label="Trang trước"
        disabled={info.page === 0}
        onClick={() => onPage(info.page - 1)}
        className={button}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <select
        aria-label="Chọn trang"
        value={info.page}
        onChange={(e) => onPage(Number(e.target.value))}
        className="h-11 rounded-full border border-line bg-surface px-3 text-base tabular-nums"
      >
        {Array.from({ length: info.pageCount }, (_, p) => (
          <option key={p} value={p}>
            {formatNumber(p * size + 1)}–{formatNumber(Math.min(total, (p + 1) * size))}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label="Trang sau"
        disabled={info.page === info.pageCount - 1}
        onClick={() => onPage(info.page + 1)}
        className={button}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </nav>
  )
}
