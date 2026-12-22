import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lessonTexts, packName, readPack } from '../src/lib/audio-pack'
import type { Lesson } from '../src/lib/types'
import { buildCollection } from './lib/build'
import { checkLinks, checkSource } from './lib/checks'
import { AUDIO_DIR, OUT_DIR, readCollection, readCollections } from './lib/source'

const errors: string[] = []

for (const info of readCollections()) {
  if (info.status !== 'ready') continue
  const src = readCollection(info.id)
  const sourceErrors = checkSource(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) continue

  const ids = new Set(src.phrases.map((p) => p.id))
  const expected = buildCollection(src)
  let links = 0
  for (const [name, content] of Object.entries(expected)) {
    const path = join(OUT_DIR, info.id, name)
    if (!existsSync(path) || readFileSync(path, 'utf8') !== content)
      errors.push(`public/data/${info.id}/${name} chưa khớp nguồn, hãy chạy "npm run data"`)
    if (!name.startsWith('lessons/')) continue
    for (const l of JSON.parse(content) as Lesson[]) {
      links += l.links.length
      errors.push(...checkLinks(l, ids))
    }
  }
  const lessonDir = join(OUT_DIR, info.id, 'lessons')
  for (const f of existsSync(lessonDir) ? readdirSync(lessonDir) : [])
    if (!(`lessons/${f}` in expected)) errors.push(`public/data/${info.id}/lessons/${f} là file thừa`)

  const by = (key: 'level' | 'type') =>
    Object.entries(Object.groupBy(src.phrases, (p) => p[key]))
      .map(([k, v]) => `${k} ${v?.length ?? 0}`)
      .join(', ')
  console.log(`${info.id}: ${src.phrases.length} cụm (${by('level')}; ${by('type')})`)
  // Câu thiếu giọng đọc sẵn vẫn nghe được bằng giọng của máy, nên chỉ nhắc chứ không chặn.
  const silent = src.lessons.filter((l) =>
    (['female', 'male'] as const).some((voice) => {
      const name = packName(l.id, voice)
      if (!(name in src.audio)) return true
      const pack = readPack(new Uint8Array(readFileSync(join(AUDIO_DIR, info.id, name))).buffer)
      return lessonTexts(l).some((t) => !pack.has(t))
    }),
  )
  if (silent.length > 0)
    console.warn(
      `  Thiếu giọng đọc sẵn, xem scripts/audio/make.py: ${silent.map((l) => `#${l.id}`).join(', ')}`,
    )
  console.log(`  ${src.lessons.length} bài học, ${links} liên kết chéo`)
}

if (errors.length > 0) {
  console.error(`\n${errors.length} lỗi:\n${errors.join('\n')}`)
  process.exit(1)
}
console.log('Dữ liệu hợp lệ.')
