import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CollectionInfo, LabeledId, LessonSource } from '../../src/lib/types'

export const ROOT = join(import.meta.dirname, '../..')
export const SRC_DIR = join(ROOT, 'data-src')
export const OUT_DIR = join(ROOT, 'public/data')
export const AUDIO_DIR = join(ROOT, 'public/audio')
export const SHARD_SIZE = 100

export interface SeedPhrase {
  id: number
  phrase: string
  level: string
  type: string
  situations: string[]
  meanings_seed: string[]
  alias_ids: number[]
}

export interface Taxonomy {
  levels: LabeledId[]
  types: LabeledId[]
  situations: string[]
}

export interface LinkOverrides {
  extraForms: Record<string, string[]>
  blockedForms: string[]
}

export interface CollectionSource {
  phrases: SeedPhrase[]
  taxonomy: Taxonomy
  overrides: LinkOverrides
  lessons: LessonSource[]
  /** Tên gói giọng đọc -> mã nội dung. */
  audio: Record<string, string>
}

export function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

export const readCollections = () => readJson<CollectionInfo[]>(join(SRC_DIR, 'collections.json'))

export function readAudio(id: string): Record<string, string> {
  const dir = join(AUDIO_DIR, id)
  if (!existsSync(dir)) return {}
  const packs = readdirSync(dir)
    .filter((f) => f.endsWith('.bin'))
    .sort()
  const hash = (f: string) =>
    createHash('sha256')
      .update(readFileSync(join(dir, f)))
      .digest('hex')
  return Object.fromEntries(packs.map((f) => [f, hash(f).slice(0, 8)]))
}

/** File trong lessons/ có thể là một bài hoặc một mảng bài (một đợt biên soạn). */
export function readCollection(id: string): CollectionSource {
  const dir = join(SRC_DIR, id)
  const lessonDir = join(dir, 'lessons')
  const files = existsSync(lessonDir) ? readdirSync(lessonDir).filter((f) => f.endsWith('.json')) : []
  const overridesPath = join(dir, 'link-overrides.json')
  return {
    phrases: readJson(join(dir, 'phrases.json')),
    taxonomy: readJson(join(dir, 'taxonomy.json')),
    overrides: existsSync(overridesPath) ? readJson(overridesPath) : { extraForms: {}, blockedForms: [] },
    lessons: files.flatMap((f) => readJson<LessonSource | LessonSource[]>(join(lessonDir, f))),
    audio: readAudio(id),
  }
}

export function shardName(id: number): string {
  const first = Math.floor((id - 1) / SHARD_SIZE) * SHARD_SIZE + 1
  const pad = (n: number) => String(n).padStart(4, '0')
  return `${pad(first)}-${pad(first + SHARD_SIZE - 1)}.json`
}
