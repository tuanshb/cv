import type { SenseImage } from './types'

let latest: { url: string; pack: Promise<Blob> } | null = null

/** Tải gói hình của một bài; các nghĩa của bài đang mở dùng chung một lần tải. */
function loadPack(url: string): Promise<Blob> {
  if (latest?.url === url) return latest.pack
  const pack = fetch(url).then((res) => {
    if (!res.ok) throw new Error(`Không tải được hình (${res.status})`)
    return res.blob()
  })
  latest = { url, pack }
  pack.catch(() => {
    if (latest?.pack === pack) latest = null
  })
  return pack
}

/** Một hình, cắt từ gói hình của bài; null khi chưa có hình. */
export async function loadPicture(collection: string, { src, range }: Pick<SenseImage, 'src' | 'range'>): Promise<Blob | null> {
  if (!src || !range) return null
  const pack = await loadPack(`${import.meta.env.BASE_URL}images/${collection}/${src}`)
  return pack.slice(...range, 'image/webp')
}
