export const PAGE_SIZES = [5, 10, 20, 30, 50] as const
export const DEFAULT_PAGE_SIZE = 50

export interface PageInfo {
  page: number
  pageCount: number
  start: number
  end: number
}

/** `offset` là vị trí mục đầu đang xem, nên đổi số thẻ/trang vẫn giữ chỗ đang đọc. */
export function pageInfo(total: number, offset: number, size: number): PageInfo {
  const pageCount = Math.max(1, Math.ceil(total / size))
  const page = Math.min(pageCount - 1, Math.max(0, Math.floor(offset / size)))
  const start = page * size
  return { page, pageCount, start, end: Math.min(total, start + size) }
}
