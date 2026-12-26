import { createHash } from 'node:crypto'
import type { CollectionMeta, Lesson, PhraseEntry } from '../../src/lib/types'
import { buildFormTable, computeLinks, type ForeignForms } from './links'
import { SHARD_SIZE, shardName, type CollectionSource } from './source'
import { tagPhraseLesson } from './topics'

/** Mỗi mục một dòng: file vẫn gọn mà diff trong git đọc được. */
const rows = (items: unknown[]) => `[\n${items.map((i) => JSON.stringify(i)).join(',\n')}\n]\n`

/** Trả về nội dung mọi file sinh ra của một bộ, theo tên file tương đối. */
export function buildCollection(src: CollectionSource, foreign: ForeignForms[] = []): Record<string, string> {
  const files: Record<string, string> = {}
  const lessonById = new Map(src.lessons.map((l) => [l.id, l]))
  const tags = new Map(src.lessons.map((l) => [l.id, tagPhraseLesson(l)]))

  const entries: PhraseEntry[] = src.phrases.map((p) => {
    const tokens = lessonById.get(p.id)?.pronunciation.ipaTokens
    return {
      id: p.id,
      phrase: p.phrase,
      level: p.level,
      type: p.type,
      situations: p.situations,
      meanings: p.meanings_seed,
      alias_ids: p.alias_ids,
      ...(tokens && { ipaTokens: tokens }),
      ...(tags.has(p.id) && { grammarTopics: tags.get(p.id)?.topics }),
    }
  })
  files['index.json'] = rows(entries)

  const table = buildFormTable(src.phrases, src.lessons, src.overrides)
  const shards = new Map<string, Lesson[]>()
  for (const l of src.lessons.toSorted((a, b) => a.id - b.id)) {
    const name = shardName(l.id)
    shards.set(name, [...(shards.get(name) ?? []), { ...tags.get(l.id)?.lesson, ...{ links: computeLinks(l, table, foreign) } } as Lesson])
  }
  for (const [name, lessons] of shards) files[`lessons/${name}`] = rows(lessons)

  const hash = createHash('sha256')
  for (const name of Object.keys(files).sort()) hash.update(name).update(files[name] ?? '')
  const meta: CollectionMeta = {
    version: hash.digest('hex').slice(0, 12),
    total: entries.length,
    ...src.taxonomy,
    shardSize: SHARD_SIZE,
    shards: Object.fromEntries([...shards].map(([name, l]) => [name, l.length])),
    audio: src.audio,
  }
  files['meta.json'] = `${JSON.stringify(meta, null, 2)}\n`
  return files
}
