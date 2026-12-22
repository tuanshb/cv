// In ra các câu cần giọng đọc của mọi bài học, cho make.py.
import { lessonTexts, packName, wordTexts } from '../../src/lib/audio-pack'
import { readCollection, readCollections } from '../lib/source'
import { readWords } from '../lib/words'

const jobs = readCollections()
  .filter((c) => c.status === 'ready')
  .flatMap(({ id, kind }) => {
    const lessons =
      kind === 'words'
        ? readWords(id).lessons.map((l) => ({ id: l.id, texts: wordTexts(l) }))
        : readCollection(id).lessons.map((l) => ({ id: l.id, texts: lessonTexts(l) }))
    return lessons.flatMap((l) =>
      (['female', 'male'] as const).map((voice) => ({
        path: `${id}/${packName(l.id, voice)}`,
        voice,
        texts: l.texts,
      })),
    )
  })
console.log(JSON.stringify(jobs))
