// In ra các câu cần giọng đọc của mọi bài học, cho make.py.
import { lessonTexts, packName } from '../../src/lib/audio-pack'
import { readCollection, readCollections } from '../lib/source'

const jobs = readCollections()
  .filter((c) => c.status === 'ready')
  .flatMap((c) =>
    readCollection(c.id).lessons.flatMap((l) =>
      (['female', 'male'] as const).map((voice) => ({
        path: `${c.id}/${packName(l.id, voice)}`,
        voice,
        texts: lessonTexts(l),
      })),
    ),
  )
console.log(JSON.stringify(jobs))
