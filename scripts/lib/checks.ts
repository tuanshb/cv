import { fullAnswer, plain } from '../../src/lib/grammar'
import { fold } from '../../src/lib/text'
import type { Example, Grammar, GrammarLesson, GrammarTask, LessonLink, LessonSource } from '../../src/lib/types'
import type { CollectionSource, SeedPhrase, Taxonomy } from './source'

const REGISTERS = ['trang trọng', 'trung tính', 'thân mật', 'tiếng lóng', 'thô tục nhẹ', 'thô tục']

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isArray = (v: unknown): v is unknown[] => Array.isArray(v)

export function checkPhrases(phrases: SeedPhrase[], tax: Taxonomy): string[] {
  const errors: string[] = []
  const levels = new Set(tax.levels.map((l) => l.id))
  const types = new Set(tax.types.map((t) => t.id))
  const situations = new Set(tax.situations)
  const ids = new Set<number>()
  const names = new Map<string, number>()
  for (const p of phrases) {
    const at = `Cụm #${p.id}`
    if (!Number.isInteger(p.id) || p.id < 1) errors.push(`${at}: id không hợp lệ`)
    if (ids.has(p.id)) errors.push(`${at}: id bị trùng`)
    ids.add(p.id)
    if (!filled(p.phrase)) errors.push(`${at}: thiếu tên cụm`)
    const name = fold(p.phrase)
    const twin = names.get(name)
    if (twin !== undefined) errors.push(`${at}: trùng tên với #${twin}`)
    names.set(name, p.id)
    if (!levels.has(p.level)) errors.push(`${at}: cấp độ lạ "${p.level}"`)
    if (!types.has(p.type)) errors.push(`${at}: loại lạ "${p.type}"`)
    if (p.situations.length === 0) errors.push(`${at}: chưa có tình huống`)
    for (const s of p.situations) if (!situations.has(s)) errors.push(`${at}: tình huống lạ "${s}"`)
    if (p.meanings_seed.length === 0 || !p.meanings_seed.every(filled))
      errors.push(`${at}: thiếu nghĩa`)
  }
  const aliases = new Set<number>()
  for (const p of phrases)
    for (const a of p.alias_ids) {
      if (ids.has(a)) errors.push(`Cụm #${p.id}: alias ${a} đang là id của một cụm khác`)
      if (aliases.has(a)) errors.push(`Cụm #${p.id}: alias ${a} dùng hai lần`)
      aliases.add(a)
    }
  return errors
}

export function checkLesson(l: LessonSource, seed: SeedPhrase | undefined): string[] {
  const errors: string[] = []
  const err = (message: string) => errors.push(`Bài #${l.id}: ${message}`)
  const count = (name: string, list: unknown, min: number, max: number) => {
    if (!isArray(list)) err(`${name} phải là danh sách`)
    else if (list.length < min || list.length > max)
      err(`${name} có ${list.length} mục, cần ${min === max ? min : `${min}-${max}`}`)
  }
  const grammar = (name: string, g: Grammar | undefined) => {
    if (!filled(g?.structure)) err(`${name} thiếu grammar.structure`)
    count(`${name}.grammar.points`, g?.points, 2, 4)
  }
  const example = (name: string, e: Example | undefined) => {
    if (!filled(e?.en) || !filled(e?.vi)) err(`${name} thiếu câu tiếng Anh hoặc bản dịch`)
    grammar(name, e?.grammar)
  }

  if (!seed) return [`Bài #${l.id}: không có trong danh mục (hoặc là alias)`]
  for (const key of ['phrase', 'level', 'type', 'situations', 'alias_ids'] as const)
    if (JSON.stringify(l[key]) !== JSON.stringify(seed[key])) err(`${key} khác danh mục`)

  // Dữ liệu biên soạn tay có thể thiếu hẳn một nhánh; báo lỗi rõ thay vì dừng giữa chừng.
  try {
    if (!filled(l.pronunciation.ipa)) err('thiếu IPA')
    count('pronunciation.ipaTokens', l.pronunciation.ipaTokens, 1, 40)
    if (!l.pronunciation.ipaTokens.every((t) => filled(t.word) && filled(t.ipa)))
      err('ipaTokens có từ thiếu phiên âm')
    count('meanings', l.meanings, 1, 3)
    for (const m of l.meanings) {
      if (!filled(m.vi)) err('có nghĩa để trống')
      if (!REGISTERS.includes(m.register)) err(`nhãn sắc thái lạ "${m.register}"`)
    }
    const e = l.explanation
    if (!filled(e.core)) err('thiếu explanation.core')
    count('usagePatterns', e.usagePatterns, 1, 3)
    e.usagePatterns.forEach((u, i) => {
      if (!filled(u.pattern)) err(`usagePatterns[${i}] thiếu cấu trúc`)
      example(`usagePatterns[${i}].example`, u.example)
    })
    count('nuances', e.nuances, 0, 20)
    count('commonMistakes', e.commonMistakes, 0, 20)
    count('contrasts', e.contrasts, 0, 3)
    count('synonyms', l.related.synonyms, 0, 4)
    count('antonyms', l.related.antonyms, 0, 3)
    count('collocations', l.related.collocations, 0, 20)
    count('forms.variants', l.forms.variants, 0, 20)
    count('examples', l.examples, 3, 3)
    l.examples.forEach((x, i) => example(`examples[${i}]`, x))
    count('extraExamples', l.extraExamples, 3, 3)
    l.extraExamples.forEach((x, i) => example(`extraExamples[${i}]`, x))
    count('dialogues', l.dialogues, 0, 1)
    l.dialogues.forEach((d, i) => {
      count(`dialogues[${i}].lines`, d.lines, 2, 4)
      if (!d.lines.every((x) => filled(x.speaker) && filled(x.en) && filled(x.vi)))
        err(`dialogues[${i}] có lượt lời thiếu nội dung`)
      grammar(`dialogues[${i}]`, d.grammar)
    })
    count('practice.rewrite', l.practice.rewrite, 3, 3)
    l.practice.rewrite.forEach((r, i) => {
      if (!filled(r.prompt) || !filled(r.hint) || !filled(r.sampleAnswer))
        err(`rewrite[${i}] thiếu đề, gợi ý hoặc đáp án`)
      else if (fold(r.prompt).includes(fold(l.phrase))) err(`rewrite[${i}]: đề đã chứa sẵn cụm`)
    })
    count('practice.sampleSentences', l.practice.sampleSentences, 2, 2)
    if (!['high', 'medium', 'low'].includes(l.quality.confidence)) err('quality.confidence lạ')
  } catch (e) {
    err(`thiếu trường bắt buộc (${e instanceof Error ? e.message : String(e)})`)
  }
  return errors
}

/** `catalogs`: các id có thật của từng bộ. */
export function checkLinks(
  l: { id: number; links: LessonLink[] },
  own: string,
  catalogs: ReadonlyMap<string, ReadonlySet<number>>,
): string[] {
  return l.links.flatMap(({ phrase, targetId, collection, where }) => {
    const at = `Bài #${l.id}, liên kết "${phrase}" tại ${where}`
    if (collection === own) return [`${at}: ghi thừa tên bộ`]
    if (targetId === l.id && !collection) return [`${at}: trỏ về chính nó`]
    if (!catalogs.get(collection ?? own)?.has(targetId)) return [`${at}: đích #${targetId} không tồn tại`]
    // Đáp án được ghép lúc hiển thị, không nằm sẵn trong bài.
    const task = 'sections' in l ? /^practice\[(\d+)\]\.answer$/.exec(where) : null
    const value = task
      ? fullAnswer((l as GrammarLesson).practice[Number(task[1])] as GrammarTask)
      : where
      .split(/[.[\]]+/)
      .filter(Boolean)
      .reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], l)
    return typeof value === 'string' && plain(value).includes(phrase) ? [] : [`${at}: không thấy chữ này`]
  })
}

export function checkSource(src: CollectionSource): string[] {
  const seeds = new Map(src.phrases.map((p) => [p.id, p]))
  const errors = checkPhrases(src.phrases, src.taxonomy)
  const seen = new Set<number>()
  for (const l of src.lessons) {
    if (seen.has(l.id)) errors.push(`Bài #${l.id}: có hai bản trong lessons/`)
    seen.add(l.id)
    errors.push(...checkLesson(l, seeds.get(l.id)))
  }
  return errors
}
