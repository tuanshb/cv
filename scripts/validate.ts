import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { grammarTexts, lessonTexts, packName, readPack, wordTexts } from '../src/lib/audio-pack'
import type { LessonLink } from '../src/lib/types'
import { buildCollection } from './lib/build'
import { checkLinks, checkSource } from './lib/checks'
import { foreignFor } from './lib/foreign'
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

const catalogs = new Map(
  readCollections()
    .filter((c) => c.status === 'ready')
    .map(({ id, kind }) => {
      const items = kind === 'words' ? readWords(id).words : kind === 'grammar' ? readGrammar(id).topics : readCollection(id).phrases
      return [id, new Set(items.map((x) => x.id))]
    }),
)

/** Mọi liên kết phải có đích và đúng chữ tại chỗ của nó. Trả về số liên kết sang bộ khác. */
function validateLinks(id: string, files: Record<string, string>): string {
  let inside = 0
  let outside = 0
  for (const [name, content] of Object.entries(files)) {
    if (!name.startsWith('lessons/')) continue
    for (const l of JSON.parse(content) as { id: number; links: LessonLink[] }[]) {
      errors.push(...checkLinks(l, id, catalogs))
      for (const x of l.links) if (x.collection) outside++; else inside++
    }
  }
  return `${inside} liên kết trong bộ, ${outside} sang bộ khác`
}

const tally = <T>(items: T[], key: (item: T) => string) =>
  [...Map.groupBy(items, key)].map(([k, v]) => `${k} ${v.length}`).join(', ')

function validateWords(id: string): void {
  const src = readWords(id)
  const sourceErrors = checkWords(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return
  const files = buildWords(src, foreignFor(id))
  compareOutput(id, files)
  const senses = src.words.reduce((n, w) => n + w.meanings_seed.length, 0)
  console.log(`${id}: ${src.words.length} từ (${tally(src.words, (w) => w.level)}), ${senses} nghĩa`)
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: wordTexts(l) })),
  )
  const written = src.lessons.reduce((n, l) => n + l.senses.length, 0)
  console.log(`  ${src.lessons.length} bài học, ${Object.keys(src.images).length} / ${written} nghĩa đã có hình, ${validateLinks(id, files)}`)
}

function validateGrammar(id: string): void {
  const src = readGrammar(id)
  const sourceErrors = checkGrammar(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return
  const files = buildGrammar(src, foreignFor(id))
  compareOutput(id, files)
  console.log(`${id}: ${src.topics.length} chủ điểm (${tally(src.topics, (t) => t.level)})`)
  const names = new Map(src.topics.map((t) => [t.id, t.en]))
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: grammarTexts(l, names.get(l.id) ?? '') })),
  )
  console.log(`  ${src.lessons.length} bài học, ${validateLinks(id, files)}`)
}

function validatePhrases(id: string): void {
  const src = readCollection(id)
  const sourceErrors = checkSource(src)
  errors.push(...sourceErrors)
  if (sourceErrors.length > 0) return

  const expected = buildCollection(src, foreignFor(id))
  compareOutput(id, expected)
  console.log(
    `${id}: ${src.phrases.length} cụm (${tally(src.phrases, (p) => p.level)}; ${tally(src.phrases, (p) => p.type)})`,
  )
  warnSilent(
    id,
    src.audio,
    src.lessons.map((l) => ({ id: l.id, texts: lessonTexts(l) })),
  )
  console.log(`  ${src.lessons.length} bài học, ${validateLinks(id, expected)}`)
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
