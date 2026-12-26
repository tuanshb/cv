import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fullAnswer, plain, TASK_COUNTS, taskTypeAt, TASKS } from '../../src/lib/grammar'
import type {
  CollectionMeta,
  GrammarLesson,
  GrammarLessonSource,
  LabeledId,
  PhraseEntry,
} from '../../src/lib/types'
import { findLinks, type Field, type ForeignForms } from './links'
import { readAudio, readJson, SHARD_SIZE, shardName, SRC_DIR } from './source'
import type { SeedWord } from './words'

export interface Topic {
  id: number
  title: string
  en: string
  level: string
  groups: string[]
  /** Toàn bộ nội dung chủ điểm phải dạy. */
  scope: string
}

export interface GrammarSource {
  topics: Topic[]
  taxonomy: { levels: LabeledId[]; groups: string[] }
  lessons: GrammarLessonSource[]
  audio: Record<string, string>
  /** Từ của Vocab 5000 và cấp của từ. */
  vocab: ReadonlyMap<string, string>
  vocabIds: ReadonlyMap<string, number>
  /** Id chủ điểm -> hình webp. */
  images: ReadonlyMap<number, Uint8Array>
  /** Cách gọi tên từng chủ điểm trong câu văn, theo id. */
  terms: Record<string, string[]>
}

/** Số chủ điểm mỗi cấp chủ dự án đã chốt. */
const EXPECTED: Record<string, number> = { A1: 18, A2: 29, B1: 16, B2: 17, C1: 13 }
/** Từ vựng gắn trong ví dụ không được khó hơn cấp của chủ điểm. */
const VOCAB_LEVELS: Record<string, string[]> = {
  A: ['A1', 'A2'],
  B: ['A1', 'A2', 'B1', 'B2'],
  C: ['A1', 'A2', 'B1', 'B2', 'C1'],
}

function readImages(dir: string): Map<number, Uint8Array> {
  const names = existsSync(dir) ? readdirSync(dir).filter((f) => /^\d{4}\.webp$/.test(f)) : []
  return new Map(names.sort().map((f) => [Number(f.slice(0, 4)), readFileSync(join(dir, f))]))
}

/** Gói hình của một chủ điểm, cùng dạng với gói hình của Vocab 5000 để dùng chung cách tải và lưu. */
export function packFigure(id: number, images: GrammarSource['images']) {
  const content = images.get(id)
  if (!content) return null
  const version = createHash('sha256').update(content).digest('hex').slice(0, 8)
  return { name: `${String(id).padStart(4, '0')}.bin`, version, content }
}

export function readGrammar(id: string): GrammarSource {
  const dir = join(SRC_DIR, id)
  const lessonDir = join(dir, 'lessons')
  const files = existsSync(lessonDir) ? readdirSync(lessonDir).filter((f) => f.endsWith('.json')) : []
  const words = readJson<SeedWord[]>(join(SRC_DIR, 'vocab-5000/words.json'))
  return {
    topics: readJson(join(dir, 'topics.json')),
    taxonomy: readJson(join(dir, 'taxonomy.json')),
    lessons: files.flatMap((f) => readJson<GrammarLessonSource[]>(join(lessonDir, f))),
    audio: readAudio(id),
    vocab: new Map(words.map((w) => [w.word.toLowerCase(), w.level])),
    terms: readJson(join(dir, 'terms.json')),
    vocabIds: new Map(words.map((w) => [w.word.toLowerCase(), w.id])),
    images: readImages(join(dir, 'images')),
  }
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

export function checkTopics({ topics, taxonomy }: Pick<GrammarSource, 'topics' | 'taxonomy'>): string[] {
  const errors: string[] = []
  const groups = new Set(taxonomy.groups)
  topics.forEach((t, i) => {
    if (t.id !== i + 1) errors.push(`Chủ điểm #${t.id}: id phải liên tục từ 1, ở vị trí này cần ${i + 1}`)
    if (![t.title, t.en, t.scope].every(filled)) errors.push(`Chủ điểm #${t.id}: thiếu tên`)
    if (t.groups.length === 0 || !t.groups.every((g) => groups.has(g)))
      errors.push(`Chủ điểm #${t.id}: thiếu nhóm hoặc nhóm lạ`)
  })
  for (const name of ['title', 'en'] as const)
    if (new Set(topics.map((t) => t[name])).size !== topics.length) errors.push(`Có ${name} trùng nhau`)
  for (const [level, wanted] of Object.entries(EXPECTED)) {
    const n = topics.filter((t) => t.level === level).length
    if (n !== wanted) errors.push(`Cấp ${level}: có ${n} chủ điểm, cần ${wanted}`)
  }
  return errors
}

export function checkGrammarLesson(l: GrammarLessonSource, src: Pick<GrammarSource, 'topics' | 'vocab'>): string[] {
  const topic = src.topics.find((t) => t.id === l.id)
  if (!topic) return [`Bài #${l.id}: không có trong danh mục`]
  const errors: string[] = []
  const err = (message: string) => errors.push(`Bài #${l.id}: ${message}`)
  const count = (name: string, list: unknown[], min: number, max: number) => {
    if (list.length < min || list.length > max) err(`${name} có ${list.length} mục, cần ${min}-${max}`)
  }
  try {
    if (!filled(l.goal) || !filled(l.tip)) err('thiếu mục tiêu hoặc mẹo nhớ')
    for (const id of [...l.before, ...l.next])
      if (id === l.id || !src.topics.some((t) => t.id === id)) err(`liên kết tới chủ điểm lạ #${id}`)
    count('sections', l.sections, 2, 4)
    for (const s of l.sections) {
      if (!filled(s.title)) err('phần lý thuyết thiếu tên')
      count(`phần "${s.title}"`, s.blocks, 1, 12)
      for (const b of s.blocks) {
        if (b.kind === 'table') {
          if (b.rows.length === 0 || b.rows.some((r) => r.length !== b.head.length))
            err(`phần "${s.title}": bảng thiếu ô`)
        } else if (b.kind === 'example' ? !filled(b.en) || !filled(b.vi) : !filled(b.text))
          err(`phần "${s.title}": có mục để trống`)
        const marks = JSON.stringify(b).match(/\*\*/g)?.length ?? 0
        if (marks % 2 !== 0) err(`phần "${s.title}": dấu in đậm không đủ cặp`)
      }
    }
    if (!l.sections.some((s) => s.blocks.some((b) => b.kind === 'formula'))) err('thiếu công thức')
    count('examples', l.examples, 6, 8)
    for (const x of l.examples) {
      if (![x.en, x.vi, x.grammar.structure].every(filled)) err(`ví dụ thiếu nội dung (${x.en})`)
      count(`giải thích của "${x.en}"`, x.grammar.points, 1, 4)
      for (const w of x.words) {
        const level = src.vocab.get(w.toLowerCase())
        if (!level) err(`"${w}" không có trong Vocab 5000`)
        else if (!VOCAB_LEVELS[topic.level.charAt(0)]?.includes(level)) err(`"${w}" (${level}) quá khó cho cấp ${topic.level}`)
      }
    }
    count('mistakes', l.mistakes, 3, 5)
    if (!l.mistakes.every((m) => filled(m.wrong) && filled(m.right) && filled(m.why))) err('lỗi thường gặp thiếu nội dung')
    if (l.practice.length !== TASKS) err(`có ${l.practice.length} câu luyện, cần ${TASKS}`)
    l.practice.forEach((p, i) => {
      if (p.type !== taskTypeAt(i))
        err(`câu ${i + 1} phải là ${taskTypeAt(i)} (${Object.values(TASK_COUNTS).join(', ')} câu mỗi loại)`)
      if (![p.prompt, p.hint, p.note, ...p.answers].every(filled) || p.answers.length === 0)
        err(`câu ${i + 1} thiếu nội dung`)
      if ((p.type === 'fill') !== /_{3,}/.test(p.prompt)) err(`câu ${i + 1}: chỗ trống không khớp loại câu`)
    })
    if (!['high', 'medium', 'low'].includes(l.quality.confidence)) err('quality.confidence lạ')
  } catch (e) {
    err(`thiếu trường bắt buộc (${e instanceof Error ? e.message : String(e)})`)
  }
  return errors
}

function checkTerms({ terms, topics }: GrammarSource): string[] {
  const seen = new Set<string>()
  return Object.entries(terms).flatMap(([id, list]) => {
    const errors = topics.some((t) => t.id === Number(id)) ? [] : [`terms.json: không có chủ điểm #${id}`]
    for (const term of list) {
      if (!filled(term) || !term.includes(' ') || seen.has(term)) errors.push(`terms.json: "${term}" trùng hoặc chỉ có một từ`)
      seen.add(term)
    }
    return errors
  })
}

export function checkGrammar(src: GrammarSource): string[] {
  const errors = [...checkTopics(src), ...checkTerms(src)]
  const seen = new Set<number>()
  for (const l of src.lessons) {
    if (seen.has(l.id)) errors.push(`Bài #${l.id}: có hai bản trong lessons/`)
    seen.add(l.id)
    errors.push(...checkGrammarLesson(l, src))
  }
  for (const id of src.images.keys())
    if (!src.lessons.some((l) => l.id === id && l.figure)) errors.push(`Hình của chủ điểm #${id} chưa có phần figure trong bài`)
  return errors
}

/** Chữ trong bài ngữ pháp có thể mở bài của bộ khác. */
function foreignFields(l: GrammarLessonSource): Field[] {
  const prose = (where: string, text: string): Field => ({ where, text: plain(text), kind: 'prose' })
  const en = (where: string, text: string): Field => ({ where, text: plain(text) })
  return [
    ...l.sections.flatMap((s, i) =>
      s.blocks.flatMap((b, j): Field[] => {
        const at = `sections[${i}].blocks[${j}]`
        if (b.kind === 'example') return [en(`${at}.en`, b.en)]
        if (b.kind === 'table') return b.rows.flatMap((r, y) => r.map((c, x) => prose(`${at}.rows[${y}][${x}]`, c)))
        return [prose(`${at}.text`, b.text)]
      }),
    ),
    ...l.examples.map((x, i) => en(`examples[${i}].en`, x.en)),
    ...l.mistakes.flatMap((m, i) => [en(`mistakes[${i}].right`, m.right), prose(`mistakes[${i}].why`, m.why)]),
    prose('tip', l.tip),
    ...l.practice.flatMap((p, i) => [
      ...(p.type === 'translate' ? [] : [en(`practice[${i}].prompt`, p.prompt)]),
      en(`practice[${i}].answer`, fullAnswer(p)),
      prose(`practice[${i}].note`, p.note),
    ]),
  ]
}

const rows = (items: unknown[]) => `[\n${items.map((i) => JSON.stringify(i)).join(',\n')}\n]\n`

export function buildGrammar(src: GrammarSource, foreign: ForeignForms[] = []): Record<string, string> {
  const files: Record<string, string> = {}
  const written = new Set(src.lessons.map((l) => l.id))
  files['index.json'] = rows(
    src.topics.map(
      (t): PhraseEntry => ({
        id: t.id,
        phrase: t.title,
        en: t.en,
        level: t.level,
        type: '',
        situations: t.groups,
        meanings: t.scope === t.title ? [] : [t.scope],
        alias_ids: [],
        ...(written.has(t.id) && { hasLesson: true }),
      }),
    ),
  )
  const shards = new Map<string, GrammarLesson[]>()
  for (const l of src.lessons.toSorted((a, b) => a.id - b.id)) {
    const links = findLinks(foreignFields(l), { foreign, own: new Set(src.terms[l.id]), ownId: l.id })
    const name = shardName(l.id)
    const examples = l.examples.map((x) => ({
      ...x,
      vocab: x.words.flatMap((word) => {
        const id = src.vocabIds.get(word.toLowerCase())
        const level = src.vocab.get(word.toLowerCase())
        return id === undefined || level === undefined ? [] : [{ word, id, level }]
      }),
    }))
    const pack = packFigure(l.id, src.images)
    const figure = l.figure && {
      ...l.figure,
      ...(pack && { src: `${pack.name}?v=${pack.version}`, range: [0, pack.content.length] as [number, number] }),
    }
    shards.set(name, [...(shards.get(name) ?? []), { ...l, examples, ...(figure && { figure }), links }])
  }
  for (const [name, lessons] of shards) files[`lessons/${name}`] = rows(lessons)

  const hash = createHash('sha256')
  for (const name of Object.keys(files).sort()) hash.update(name).update(files[name] ?? '')
  const meta: CollectionMeta = {
    version: hash.digest('hex').slice(0, 12),
    total: src.topics.length,
    levels: src.taxonomy.levels,
    types: [],
    situations: src.taxonomy.groups,
    shardSize: SHARD_SIZE,
    shards: Object.fromEntries([...shards].map(([name, l]) => [name, l.length])),
    audio: src.audio,
  }
  files['meta.json'] = `${JSON.stringify(meta, null, 2)}\n`
  return files
}
