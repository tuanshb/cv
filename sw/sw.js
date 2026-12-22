// Vite thay hai hằng này khi build (xem sw/plugin.ts).
const VERSION = '__VERSION__'
const PRECACHE = '__PRECACHE__'

const SHELL = `ea-shell-${VERSION}`
// Bài học đã mở được giữ qua các phiên bản để vẫn học offline sau khi cập nhật.
const LESSONS = 'ea-lessons'
const AUDIO = 'ea-audio'
const IMAGES = 'ea-images'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('ea-shell-') && k !== SHELL).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

/** Trả bản đã lưu ngay, đồng thời tải bản mới cho lần sau. */
async function lesson(event) {
  const cache = await caches.open(LESSONS)
  const saved = await cache.match(event.request, { ignoreVary: true })
  const fresh = fetch(event.request, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await cache.put(event.request, res.clone())
    return res
  })
  if (!saved) return fresh
  event.waitUntil(fresh.catch(() => undefined))
  return saved
}

/** Địa chỉ giọng đọc và hình có mã nội dung, nên bản đã lưu luôn đúng; bản cũ của cùng file thì bỏ. */
async function versioned(name, request) {
  const cache = await caches.open(name)
  const saved = await cache.match(request, { ignoreVary: true })
  if (saved) return saved
  const res = await fetch(request)
  if (res.ok) {
    await cache.delete(request, { ignoreSearch: true, ignoreVary: true })
    await cache.put(request, res.clone())
  }
  return res
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return
  if (/\/data\/[^/]+\/lessons\//.test(url.pathname)) {
    event.respondWith(lesson(event))
    return
  }
  if (/\/audio\/[^/]+\/[^/]+\.bin$/.test(url.pathname)) {
    event.respondWith(versioned(AUDIO, request))
    return
  }
  if (/\/images\/[^/]+\/[^/]+\.webp$/.test(url.pathname)) {
    event.respondWith(versioned(IMAGES, request))
    return
  }
  const key = request.mode === 'navigate' ? './' : request
  event.respondWith(
    caches
      .open(SHELL)
      .then((cache) => cache.match(key, { ignoreSearch: true, ignoreVary: true }))
      .then((saved) => saved ?? fetch(request)),
  )
})
