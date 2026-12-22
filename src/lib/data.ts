import { setLibrary } from './clips'
import type { CollectionInfo, CollectionMeta, PhraseEntry } from './types'

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!res.ok) throw new Error(`Không tải được ${path} (${res.status})`)
  return (await res.json()) as T
}

export const loadCollections = () => getJson<CollectionInfo[]>('collections.json')

export async function loadCollection(id: string) {
  const [meta, entries] = await Promise.all([
    getJson<CollectionMeta>(`${id}/meta.json`),
    getJson<PhraseEntry[]>(`${id}/index.json`),
  ])
  return { meta, entries }
}

/** Một bộ đã tải xong danh mục. */
export interface Library {
  info: CollectionInfo
  meta: CollectionMeta
  entries: PhraseEntry[]
}

const libraries = new Map<string, Promise<Library>>()

/** Tải bộ khác với bộ đang mở, để xem một bài mà không rời bài hiện tại. */
export function loadLibrary(id: string): Promise<Library> {
  let library = libraries.get(id)
  if (!library) {
    library = Promise.all([loadCollections(), loadCollection(id)]).then(([collections, loaded]) => {
      const info = collections.find((c) => c.id === id)
      if (!info) throw new Error(`Không có bộ ${id}`)
      setLibrary(id, loaded.meta.audio)
      return { info, ...loaded }
    })
    libraries.set(id, library)
    library.catch(() => libraries.delete(id))
  }
  return library
}

const shards = new Map<string, Promise<{ id: number }[]>>()

/** Tải bài học theo shard; trả về null khi cụm chưa có bài. */
export async function loadLesson<L extends { id: number }>(
  collection: string,
  meta: CollectionMeta,
  id: number,
): Promise<L | null> {
  const first = Math.floor((id - 1) / meta.shardSize) * meta.shardSize + 1
  const pad = (n: number) => String(n).padStart(4, '0')
  const name = `${pad(first)}-${pad(first + meta.shardSize - 1)}.json`
  if (!(name in meta.shards)) return null
  const path = `${collection}/lessons/${name}`
  let shard = shards.get(path)
  if (!shard) {
    shard = getJson<{ id: number }[]>(path)
    shards.set(path, shard)
    // Lỗi mạng không được giữ lại, để bấm "Thử lại" còn tải tiếp.
    shard.catch(() => shards.delete(path))
  }
  return ((await shard).find((l) => l.id === id) as L | undefined) ?? null
}
