import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { grammarTexts, lessonTexts, packName, readPack, wordTexts } from '../src/lib/audio-pack'
import type { Lesson } from '../src/lib/types'
import { buildCollection } from './lib/build'
import { checkLinks, checkSource } from './lib/checks'
import { buildGrammar, checkGrammar, readGrammar } from './lib/grammar'
import { AUDIO_DIR, OUT_DIR, readCollection, readCollections } from './lib/source'
import { buildWords, checkWords, readWords } from './lib/words'

const errors: string[] = []

/** File trong public/data phải đúng như dữ liệu nguồn sinh ra, không thiếu không thừa. */
function compareOutput(id: string, expected: Record<string, string>): void {
  for (const [name, content] of Object.entries(expected)) {
    const path = join(OUT_DIR, id, name)
    if (!existsSync(path) || readFileSync(path, 'utf8') !== content)
      errors.push(`public/data/${id}/${name} chưa khớp nguồn, hãy chạy "npm run data"`)
  }
  const lessonDir = join(OUT_DIR, id, 'lessons')
  for (const f of existsSync(lessonDir) ? readdirSync(lessonDir) : [])
    if (!(`lessons/${f}` in expected)) errors.push(`public/data/${id}/lessons/${f} là file thừa`)
}

// Câu thiếu giọng đọc sẵn vẫn nghe được bằng giọng của máy, nên chỉ nhắc chứ không chặn.
function warnSilent(id: string, audio: Record<string, string>, lessons: { id: number; texts: string[] }[]) {
  const silent = lessons.filter((l) =>
    (['female', 'male'] as const).some((voice) => {
      const name = packName(l.id, voice)
      if (!(name in audio)) return true
      const pack = readPack(new Uint8Array(readFileSync(join(AUDIO_DIR, id, name))).buffer)
      return l.texts.some((t) => !pack.has(t))
    }),
  )
  if (silent.length > 0)
    console.warn(`  Thiếu giọng đọc sẵn, xem scripts/audio/make.py: ${silent.map((l) => `#${l.id}`).join(', ')}`)
}

const tally = <T>(items: T[], key: (item: T) => string) =>
  [...Map.groupBy(items, key)].map(([k, v]) => `${k} ${v.length}`).join(', ')

function validateWords(id: string): void {
  const src = readWords(id)
  const sourceErrors = checkWords(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return
  compareOutput(id, buildWords(src))
  const senses = src.words.reduce((n, w) => n + w.meanings_seed.length, 0)
  console.log(`${id}: ${src.words.length} từ (${tally(src.words, (w) => w.level)}), ${senses} nghĩa`)
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: wordTexts(l) })),
  )
  const written = src.lessons.reduce((n, l) => n + l.senses.length, 0)
  console.log(`  ${src.lessons.length} bài học, ${Object.keys(src.images).length} / ${written} nghĩa đã có hình`)
}

function validateGrammar(id: string): void {
  const src = readGrammar(id)
  const sourceErrors = checkGrammar(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return
  compareOutput(id, buildGrammar(src))
  console.log(`${id}: ${src.topics.length} chủ điểm (${tally(src.topics, (t) => t.level)})`)
  const names = new Map(src.topics.map((t) => [t.id, t.en]))
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: grammarTexts(l, names.get(l.id) ?? '') })),
  )
  console.log(`  ${src.lessons.length} bài học`)
}

function validatePhrases(id: string): void {
  const src = readCollection(id)
  const sourceErrors = checkSource(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return

  const ids = new Set(src.phrases.map((p) => p.id))
  const expected = buildCollection(src)
  compareOutput(id, expected)
  let links = 0
  for (const [name, content] of Object.entries(expected)) {
    if (!name.startsWith('lessons/')) continue
    for (const l of JSON.parse(content) as Lesson[]) {
      links += l.links.length
      errors.push(...checkLinks(l, ids))
    }
  }
  console.log(
    `${id}: ${src.phrases.length} cụm (${tally(src.phrases, (p) => p.level)}; ${tally(src.phrases, (p) => p.type)})`,
  )
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: lessonTexts(l) })),
  )
  console.log(`  ${src.lessons.length} bài học, ${links} liên kết chéo`)
}

for (const { id, status, kind } of readCollections()) {
  if (status !== 'ready') continue
  if (kind === 'words') validateWords(id)
  else if (kind === 'grammar') validateGrammar(id)
  else validatePhrases(id)
}

if (errors.length > 0) {
  console.error(`\n${errors.length} lỗi:\n${errors.join('\n')}`)
  process.exit(1)
}
console.log('Dữ liệu hợp lệ.')
