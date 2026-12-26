import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type {
  CollectionMeta,
  LabeledId,
  LessonLink,
  PhraseEntry,
  WordLesson,
  WordLessonSource,
} from '../../src/lib/types'
import { PARTS_OF_SPEECH, wordForms } from '../../src/lib/words'
import { findLinks, grammarFields, type Field, type ForeignForms } from './links'
import { readAudio, readJson, ROOT, SHARD_SIZE, shardName, SRC_DIR } from './source'
import { tagWordLesson } from './topics'

/** Gói hình sinh ra từ data-src/<bộ>/images, không đưa vào git. */
export const IMAGE_DIR = join(ROOT, 'public/images')
export const PRACTICE_PER_SENSE = 3

export interface SeedWord {
  id: number
  word: string
  ipa: string
  level: string
  topics: string[]
  meanings_seed: string[]
}

export interface WordSource {
  words: SeedWord[]
  taxonomy: { levels: LabeledId[]; topics: string[] }
  lessons: WordLessonSource[]
  audio: Record<string, string>
  /** Tên file hình -> nội dung. */
  images: ReadonlyMap<string, Uint8Array>
}

/** Số liệu danh mục chủ dự án đã chốt; lệch là dữ liệu bị sửa nhầm. */
const EXPECTED = {
  levels: { A1: 856, A2: 793, B1: 690, B2: 1298, C1: 1273 } as Record<string, number>,
  topicUses: 7666,
  /** Số nghĩa -> số từ. */
  meanings: { 1: 2840, 2: 1763, 3: 284, 4: 23 } as Record<number, number>,
}

export const imageName = (id: number, senseNo: number) => `${String(id).padStart(4, '0')}-${senseNo}.webp`

function readImages(dir: string): Map<string, Uint8Array> {
  const names = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp')) : []
  return new Map(names.sort().map((f) => [f, readFileSync(join(dir, f))]))
}

/**
 * Hình của một bài nối liền nhau thành một gói, vị trí từng hình ghi ở `range` của nghĩa.
 * Để riêng từng hình thì cả ứng dụng vượt giới hạn 20.000 file của Cloudflare.
 */
export function packImages({ id, senses }: WordLessonSource, images: WordSource['images']) {
  const parts: Uint8Array[] = []
  const ranges = new Map<number, [number, number]>()
  let at = 0
  for (const { senseNo } of senses) {
    const image = images.get(imageName(id, senseNo))
    if (!image) continue
    parts.push(image)
    ranges.set(senseNo, [at, at + image.length])
    at += image.length
  }
  if (parts.length === 0) return null
  const content = Buffer.concat(parts)
  const version = createHash('sha256').update(content).digest('hex').slice(0, 8)
  return { name: `${String(id).padStart(4, '0')}.bin`, version, content, ranges }
}

export function readWords(id: string): WordSource {
  const dir = join(SRC_DIR, id)
  const lessonDir = join(dir, 'lessons')
  const files = existsSync(lessonDir) ? readdirSync(lessonDir).filter((f) => f.endsWith('.json')) : []
  return {
    words: readJson(join(dir, 'words.json')),
    taxonomy: readJson(join(dir, 'taxonomy.json')),
    lessons: files.flatMap((f) => readJson<WordLessonSource[]>(join(lessonDir, f))),
    audio: readAudio(id),
    images: readImages(join(dir, 'images')),
  }
}

const wordKey = (word: string) => word.normalize('NFC').toLowerCase().replace(/’/g, "'").trim()

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

export function checkCatalog(src: Pick<WordSource, 'words' | 'taxonomy'>): string[] {
  const { words, taxonomy } = src
  const errors: string[] = []
  const topics = new Set(taxonomy.topics)
  const levels = new Map<string, number>()
  const meanings = new Map<number, number>()
  const names = new Map<string, number>()
  let uses = 0
  words.forEach((w, i) => {
    const at = `Từ #${w.id}`
    if (w.id !== i + 1) errors.push(`${at}: id phải liên tục từ 1, ở vị trí này cần ${i + 1}`)
    if (!filled(w.word) || !filled(w.ipa)) errors.push(`${at}: thiếu từ hoặc IPA`)
    // Giữ dấu khi so: resume và résumé là hai từ khác nhau.
    const name = wordKey(w.word)
    const twin = names.get(name)
    if (twin !== undefined) errors.push(`${at}: trùng với #${twin}`)
    names.set(name, w.id)
    if (w.topics.length === 0) errors.push(`${at}: thiếu chủ đề`)
    for (const t of w.topics) if (!topics.has(t)) errors.push(`${at}: chủ đề lạ "${t}"`)
    if (!w.meanings_seed.every(filled)) errors.push(`${at}: có nghĩa để trống`)
    uses += w.topics.length
    levels.set(w.level, (levels.get(w.level) ?? 0) + 1)
    meanings.set(w.meanings_seed.length, (meanings.get(w.meanings_seed.length) ?? 0) + 1)
  })
  const same = (name: string, found: Map<string | number, number>, wanted: Record<string, number>) => {
    for (const key of new Set([...[...found.keys()].map(String), ...Object.keys(wanted)])) {
      const n = found.get(key) ?? found.get(Number(key)) ?? 0
      if (n !== (wanted[key] ?? 0)) errors.push(`${name} ${key}: có ${n} từ, cần ${wanted[key] ?? 0}`)
    }
  }
  same('Cấp', levels, EXPECTED.levels)
  same('Số nghĩa', meanings, EXPECTED.meanings)
  if (uses !== EXPECTED.topicUses) errors.push(`Có ${uses} lượt gán chủ đề, cần ${EXPECTED.topicUses}`)
  if (JSON.stringify(taxonomy.levels.map((l) => l.id)) !== JSON.stringify(Object.keys(EXPECTED.levels)))
    errors.push('Danh sách cấp độ khác A1, A2, B1, B2, C1')
  return errors
}

export function checkWordLesson(l: WordLessonSource, seed: SeedWord | undefined): string[] {
  if (!seed) return [`Bài #${l.id}: không có trong danh mục`]
  const errors: string[] = []
  const err = (message: string) => errors.push(`Bài #${l.id}: ${message}`)
  const count = (name: string, list: unknown[], min: number, max: number) => {
    if (list.length < min || list.length > max)
      err(`${name} có ${list.length} mục, cần ${min === max ? min : `${min}-${max}`}`)
  }
  for (const key of ['word', 'ipa', 'level'] as const) if (l[key] !== seed[key]) err(`${key} khác danh mục`)
  if (JSON.stringify(l.topics) !== JSON.stringify(seed.topics)) err('topics khác danh mục')
  // Dữ liệu biên soạn có thể thiếu hẳn một nhánh; báo lỗi rõ thay vì dừng giữa chừng.
  try {
    const seeds = seed.meanings_seed.length
    if (l.senses.length !== seeds) err(`có ${l.senses.length} nghĩa, danh mục có ${seeds}`)
    l.senses.forEach((s, i) => {
      const at = `nghĩa ${i + 1}`
      if (s.senseNo !== i + 1) err(`${at}: senseNo phải là ${i + 1}`)
      if (![s.partOfSpeech, s.meaningVi, s.register].every(filled)) err(`${at}: thiếu loại từ, nghĩa hoặc sắc thái`)
      if (!(s.partOfSpeech in PARTS_OF_SPEECH)) err(`${at}: loại từ lạ "${s.partOfSpeech}"`)
      if (!filled(s.image.alt) || !filled(s.image.prompt)) err(`${at}: thiếu mô tả hình`)
      count(`${at}: examples`, s.examples, 3, 5)
      for (const x of s.examples) {
        if (![x.collocation, x.collocationVi, x.en, x.vi, x.grammar.structure].every(filled))
          err(`${at}: ví dụ thiếu nội dung (${x.en})`)
        count(`${at}: ngữ pháp của "${x.en}"`, x.grammar.points, 2, 4)
      }
      count(`${at}: extraExplanation`, s.extraExplanation, 0, 4)
      if (!s.extraExplanation.every((x) => filled(x.title) && filled(x.body))) err(`${at}: giải thích thêm bị trống`)
      count(`${at}: synonyms`, s.synonyms, 0, 3)
      count(`${at}: antonyms`, s.antonyms, 0, 3)
      for (const x of [...s.synonyms, ...s.antonyms])
        if (![x.phrase, x.nuance, x.en, x.vi].every(filled)) err(`${at}: đồng/trái nghĩa thiếu nội dung (${x.phrase})`)
      count(`${at}: practice`, s.practice, PRACTICE_PER_SENSE, PRACTICE_PER_SENSE)
      for (const p of s.practice) {
        if (![p.promptVi, p.hint, p.sampleAnswer].every(filled)) err(`${at}: câu luyện thiếu nội dung`)
        count(`${at}: alsoCorrect`, p.alsoCorrect, 0, 2)
      }
    })
    if (!l.wordFamily.every((w) => filled(w.word) && filled(w.partOfSpeech) && filled(w.meaningVi)))
      err('họ từ thiếu nội dung')
    if (!['high', 'medium', 'low'].includes(l.quality.confidence)) err('quality.confidence lạ')
  } catch (e) {
    err(`thiếu trường bắt buộc (${e instanceof Error ? e.message : String(e)})`)
  }
  return errors
}

export function checkWords(src: WordSource): string[] {
  const seeds = new Map(src.words.map((w) => [w.id, w]))
  const errors = checkCatalog(src)
  const seen = new Set<number>()
  const wanted = new Set<string>()
  for (const l of src.lessons) {
    if (seen.has(l.id)) errors.push(`Bài #${l.id}: có hai bản trong lessons/`)
    seen.add(l.id)
    errors.push(...checkWordLesson(l, seeds.get(l.id)))
    for (const s of l.senses) wanted.add(imageName(l.id, s.senseNo))
  }
  for (const name of src.images.keys()) if (!wanted.has(name)) errors.push(`Hình ${name} không thuộc bài nào`)
  return errors
}

/** Chỉ liên kết từ được ghi rõ ở đồng nghĩa, trái nghĩa và họ từ; không dò chữ trong câu. */
export function wordLinks(l: WordLessonSource, byName: ReadonlyMap<string, number>): LessonLink[] {
  const terms = [
    ...l.senses.flatMap((s, i) => [
      ...s.synonyms.map((x, j) => ({ phrase: x.phrase, where: `senses[${i}].synonyms[${j}].phrase` })),
      ...s.antonyms.map((x, j) => ({ phrase: x.phrase, where: `senses[${i}].antonyms[${j}].phrase` })),
    ]),
    ...l.wordFamily.map((x, i) => ({ phrase: x.word, where: `wordFamily[${i}].word` })),
  ]
  return terms.flatMap(({ phrase, where }) => {
    const targetId = byName.get(wordKey(phrase))
    return targetId === undefined || targetId === l.id ? [] : [{ phrase, targetId, where }]
  })
}

/** Chữ trong bài từ vựng có thể mở bài của bộ khác. */
function foreignFields(l: WordLessonSource): Field[] {
  return [
    ...l.senses.flatMap((s, i): Field[] => {
      const at = `senses[${i}]`
      const related = (name: 'synonyms' | 'antonyms') =>
        s[name].flatMap((x, j): Field[] => [
          { where: `${at}.${name}[${j}].phrase`, text: x.phrase, kind: 'term' },
          { where: `${at}.${name}[${j}].en`, text: x.en },
        ])
      return [
        ...s.examples.flatMap((x, j): Field[] => [
          { where: `${at}.examples[${j}].collocation`, text: x.collocation },
          { where: `${at}.examples[${j}].en`, text: x.en },
          ...grammarFields(`${at}.examples[${j}].grammar`, x.grammar),
        ]),
        ...s.extraExplanation.map((x, j): Field => ({ where: `${at}.extraExplanation[${j}].body`, text: x.body, kind: 'prose' })),
        ...related('synonyms'),
        ...related('antonyms'),
        ...s.practice.map((p, j): Field => ({ where: `${at}.practice[${j}].sampleAnswer`, text: p.sampleAnswer })),
      ]
    }),
    ...l.wordFamily.map((w, i): Field => ({ where: `wordFamily[${i}].word`, text: w.word, kind: 'term' })),
  ]
}

/** Từ cùng bộ ở phần từ liên quan, và mọi chữ trong bài đã có bài học ở bộ khác. */
function allLinks(l: WordLessonSource, byName: ReadonlyMap<string, number>, foreign: ForeignForms[]): LessonLink[] {
  const inside = wordLinks(l, byName)
  const taken = new Set(inside.map((x) => x.where))
  const outside = findLinks(foreignFields(l), { foreign, own: new Set(wordForms(l)), ownId: l.id })
  return [...inside, ...outside.filter((x) => !taken.has(x.where))]
}

const rows = (items: unknown[]) => `[\n${items.map((i) => JSON.stringify(i)).join(',\n')}\n]\n`

export function buildWords(src: WordSource, foreign: ForeignForms[] = []): Record<string, string> {
  const files: Record<string, string> = {}
  const tags = new Map(src.lessons.map((l) => [l.id, tagWordLesson(l)]))
  files['index.json'] = rows(
    src.words.map(
      (w): PhraseEntry => ({
        id: w.id,
        phrase: w.word,
        level: w.level,
        type: '',
        situations: w.topics,
        meanings: w.meanings_seed,
        alias_ids: [],
        ipa: w.ipa,
        ...(tags.has(w.id) && { hasLesson: true, grammarTopics: tags.get(w.id)?.topics }),
      }),
    ),
  )
  const byName = new Map(src.words.map((w) => [wordKey(w.word), w.id]))
  const shards = new Map<string, WordLesson[]>()
  for (const l of src.lessons.toSorted((a, b) => a.id - b.id)) {
    const pack = packImages(l, src.images)
    const senses = (tags.get(l.id)?.lesson.senses ?? l.senses).map((s) => {
      const range = pack?.ranges.get(s.senseNo)
      return { ...s, image: { ...(pack && range && { src: `${pack.name}?v=${pack.version}`, range }), ...s.image } }
    })
    const name = shardName(l.id)
    shards.set(name, [...(shards.get(name) ?? []), { ...l, senses, links: allLinks(l, byName, foreign) }])
  }
  for (const [name, lessons] of shards) files[`lessons/${name}`] = rows(lessons)

  const hash = createHash('sha256')
  for (const name of Object.keys(files).sort()) hash.update(name).update(files[name] ?? '')
  const meta: CollectionMeta = {
    version: hash.digest('hex').slice(0, 12),
    total: src.words.length,
    levels: src.taxonomy.levels,
    types: [],
    situations: src.taxonomy.topics,
    shardSize: SHARD_SIZE,
    shards: Object.fromEntries([...shards].map(([name, l]) => [name, l.length])),
    audio: src.audio,
  }
  files['meta.json'] = `${JSON.stringify(meta, null, 2)}\n`
  return files
}
