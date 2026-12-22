/** Chỉ bật ở bản build; khung nhúng hoặc trang http có thể chặn service worker. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return
  try {
    const { serviceWorker } = navigator
    serviceWorker?.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined)
  } catch {
    // Không có học offline, phần còn lại vẫn chạy bình thường.
  }
}
