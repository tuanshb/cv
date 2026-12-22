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
