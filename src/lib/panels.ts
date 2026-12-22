import { useSyncExternalStore } from 'react'

export type Panel = 'settings' | 'api' | 'profile'

const PANELS: readonly unknown[] = ['settings', 'api', 'profile'] satisfies Panel[]

const read = (state: unknown): Panel[] => {
  const panels = (state as { panels?: unknown } | null)?.panels
  return Array.isArray(panels) ? panels.filter((p): p is Panel => PANELS.includes(p)) : []
}

let open: Panel[] = []
let leaving = false
let afterClose: (() => void) | null = null
const listeners = new Set<() => void>()

function set(next: Panel[]) {
  open = next
  listeners.forEach((l) => l())
}

// Sau khi tải lại trang không mở lại hộp thoại cũ còn trong lịch sử.
if (read(history.state).length > 0) history.replaceState(null, '')
window.addEventListener('popstate', (e) => {
  leaving = false
  const depth = read(e.state).length
  if (depth < open.length) set(open.slice(0, depth))
  const next = afterClose
  afterClose = null
  // Đợi mọi nơi khác xử lý xong lần lùi này rồi mới mở màn mới.
  if (next) setTimeout(next)
})

/** Mở hộp thoại trên màn đang xem. Mỗi hộp là một bước lịch sử, nên thao tác quay lại đóng đúng một hộp. */
export function openPanel(panel: Panel): void {
  if (leaving || open.includes(panel)) return
  // Giữ phần trạng thái của bài học và Flashcard bên dưới.
  history.pushState({ ...(history.state as object | null), panels: [...open, panel] }, '')
  set([...open, panel])
}

/** Đóng hộp trên cùng, hoặc mọi hộp khi cần đi sang màn khác. */
export function closePanel(all = false, then?: () => void): void {
  if (leaving || open.length === 0) return
  leaving = true
  afterClose = then ?? null
  history.go(all ? -open.length : -1)
}

export const usePanels = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => open,
  )
