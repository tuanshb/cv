// In ra các câu cần giọng đọc của mọi bài học, cho make.py.
import { grammarTexts, lessonTexts, packName, wordTexts } from '../../src/lib/audio-pack'
import type { CollectionInfo } from '../../src/lib/types'
import { readGrammar } from '../lib/grammar'
import { readCollection, readCollections } from '../lib/source'
import { readWords } from '../lib/words'

function textsOf(id: string, kind: CollectionInfo['kind']): { id: number; texts: string[] }[] {
  if (kind === 'words') return readWords(id).lessons.map((l) => ({ id: l.id, texts: wordTexts(l) }))
  if (kind === 'grammar') {
    const { topics, lessons } = readGrammar(id)
    const names = new Map(topics.map((t) => [t.id, t.en]))
    return lessons.map((l) => ({ id: l.id, texts: grammarTexts(l, names.get(l.id) ?? '') }))
  }
  return readCollection(id).lessons.map((l) => ({ id: l.id, texts: lessonTexts(l) }))
}

const jobs = readCollections()
  .filter((c) => c.status === 'ready')
  .flatMap(({ id, kind }) => {
    return textsOf(id, kind).flatMap((l) =>
      (['female', 'male'] as const).map((voice) => ({
        path: `${id}/${packName(l.id, voice)}`,
        voice,
        texts: l.texts,
      })),
    )
  })
console.log(JSON.stringify(jobs))
