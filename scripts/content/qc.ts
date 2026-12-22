// Kiểm soát chất lượng nội dung bài học, xem docs/QUALITY.md.
//   npm run qc                      kiểm tra mọi bài, báo cả bài chưa rà soát
//   npm run qc -- 11-50             chỉ các bài này, kèm cảnh báo
//   npm run qc -- --sheet 11-20     in bài ra dạng gọn để rà soát
//   npm run qc -- --approve 11-20   ghi nhận đã rà soát đạt
//   npm run qc -- --english 11-20   in câu tiếng Anh cho LanguageTool
// Số bài hiểu là của bộ everyday-american; bộ khác thì ghi thêm tên: npm run qc -- vocab-5000 1-10
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fullAnswer } from '../../src/lib/grammar'
import type { Example, GrammarLessonSource, LessonSource, WordLessonSource } from '../../src/lib/types'
import { readGrammar } from '../lib/grammar'
import { checkGrammarQuality, grammarSentences } from '../lib/grammar-quality'
import { checkQuality, checkRepeats, englishSentences, findRepeats, reviewCode, type Finding, type Sentence } from '../lib/quality'
import { readCollection, readCollections, readJson, SRC_DIR } from '../lib/source'
import { checkWordQuality, wordSentences } from '../lib/word-quality'
import { readWords } from '../lib/words'

const args = process.argv.slice(2)
const mode = args.find((a) => a.startsWith('--'))
const range = args.find((a) => /^\d+(-\d+)?$/.test(a))
const [from = 0, to = from] = range?.split('-').map(Number) ?? []
const collection = args.find((a) => /^[a-z][a-z0-9-]*$/.test(a)) ?? (range && 'everyday-american')
const wanted = (l: { id: number }) => !range || (l.id >= from && l.id <= to)

function sheet(l: LessonSource): string {
  const e = l.explanation
  const x = (k: string, v: Example) =>
    `${k} ${v.en} = ${v.vi} [${v.grammar.structure}: ${v.grammar.points.join('; ')}]`
  return [
    `\n#${l.id} ${l.phrase} ${l.pronunciation.ipa} ${l.pronunciation.stressNote ?? ''}`,
    ...l.meanings.map((m) => `NGHĨA ${m.vi} (${m.register}) ${m.note ?? ''}`),
    `CHÍNH ${e.core}`,
    ...e.usagePatterns.map((u) => x(`CT ${u.pattern} (${u.note})`, u.example)),
    `NGỮ CẢNH ${e.context ?? '-'}`,
    ...e.nuances.map((t) => `SẮC THÁI ${t}`),
    ...e.commonMistakes.map((t) => `LỖI ${t}`),
    ...e.contrasts.map((c) => `KHÁC ${c.phrase}: ${c.difference}`),
    ...(e.origin ? [`GỐC ${e.origin}`] : []),
    ...l.related.synonyms.map((s) => `~ ${s.phrase}: ${s.nuance}`),
    ...l.related.antonyms.map((s) => `>< ${s.phrase}: ${s.nuance}`),
    `ĐI KÈM ${l.related.collocations.join('; ')} | DẠNG ${l.forms.variants.join('; ')} | ${l.forms.grammarNote ?? ''}`,
    ...[...l.examples, ...l.extraExamples].map((v) => x('VD', v)),
    ...l.dialogues.flatMap((d) => [
      `HT ${d.context} [${d.grammar.structure}: ${d.grammar.points.join('; ')}]`,
      ...d.lines.map((v) => `  ${v.speaker}: ${v.en} = ${v.vi}`),
    ]),
    ...l.practice.rewrite.map((r) => `ĐỀ ${r.prompt} (${r.hint}) => ${r.sampleAnswer}`),
    ...l.practice.sampleSentences.map((s) => `MẪU ${s}`),
  ].join('\n')
}

function wordSheet(l: WordLessonSource): string {
  return [
    `\n#${l.id} ${l.word} /${l.ipa}/ ${l.level} ${l.pronunciation.stressNote ?? ''}`,
    ...l.senses.flatMap((s) => [
      `NGHĨA ${s.senseNo} ${s.meaningVi} (${s.partOfSpeech}, ${s.register})`,
      `HÌNH ${s.image.alt} | ${s.image.prompt}`,
      ...s.examples.map(
        (x) =>
          `VD ${x.collocation} (${x.collocationVi}): ${x.en} = ${x.vi} [${x.grammar.structure}: ${x.grammar.points.join('; ')}]`,
      ),
      ...s.extraExplanation.map((x) => `THÊM ${x.title}: ${x.body}`),
      ...s.synonyms.map((x) => `~ ${x.phrase} (${x.nuance}): ${x.en} = ${x.vi}`),
      ...s.antonyms.map((x) => `>< ${x.phrase} (${x.nuance}): ${x.en} = ${x.vi}`),
      ...s.practice.map((p) => `ĐỀ ${p.promptVi} (${p.hint}) => ${[p.sampleAnswer, ...p.alsoCorrect].join(' / ')}`),
    ]),
    `HỌ TỪ ${l.wordFamily.map((w) => `${w.word} (${w.partOfSpeech}): ${w.meaningVi}`).join('; ')}`,
  ].join('\n')
}

function grammarSheet(l: GrammarLessonSource): string {
  return [
    `\n#${l.id} ${l.goal} (trước: ${l.before.join(', ')}; sau: ${l.next.join(', ')})`,
    ...l.sections.flatMap((s) => [
      `PHẦN ${s.title}`,
      ...s.blocks.flatMap((b) => {
        if (b.kind === 'table') return [b.head, ...b.rows].map((r) => `| ${r.join(' | ')}`)
        return b.kind === 'example' ? [`VD ${b.en} = ${b.vi}`] : [`${b.kind}: ${b.text}`]
      }),
    ]),
    ...l.examples.map(
      (x) => `VD ${x.en} = ${x.vi} [${x.grammar.structure}: ${x.grammar.points.join('; ')}] {${x.words.join(', ')}}`,
    ),
    ...l.mistakes.map((m) => `SAI ${m.wrong} ĐÚNG ${m.right}: ${m.why}`),
    `MẸO ${l.tip}`,
    ...l.practice.map(
      (p) =>
        `ĐỀ ${p.type} ${p.prompt} (${p.hint}) => ${p.type === 'fill' ? `${p.answers.join(' / ')} => ${fullAnswer(p)}` : p.answers.join(' / ')} [${p.note}]`,
    ),
  ].join('\n')
}

/** Những việc khác nhau giữa các loại bộ, còn cách chạy thì chung. */
interface Kit<L> {
  lessons: L[]
  sheet: (l: L) => string
  english: (l: L) => Sentence[]
  check: (l: L) => Finding[]
  repeats: (all: L[]) => Finding[]
}

let failed = false
function review<L extends LessonSource | WordLessonSource | GrammarLessonSource>(id: string, kit: Kit<L>): void {
  const lessons = kit.lessons.sort((a, b) => a.id - b.id)
  const chosen = lessons.filter(wanted)
  const path = join(SRC_DIR, id, 'reviews.json')
  const reviews = existsSync(path) ? readJson<Record<string, string>>(path) : {}

  if (mode === '--sheet') {
    for (const l of chosen) console.log(kit.sheet(l))
    return
  }
  if (mode === '--english') {
    for (const l of chosen) for (const s of kit.english(l)) console.log(`#${l.id} ${s.at}\t${s.en}`)
    return
  }

  const findings = [
    ...chosen.flatMap(kit.check),
    ...kit.repeats(lessons).filter((f) => !range || (f.id >= from && f.id <= to)),
  ]
  const errors = findings.filter((f) => f.level === 'error')
  if (mode === '--approve') {
    const bad = new Set(errors.map((f) => f.id))
    for (const l of chosen) if (!bad.has(l.id)) reviews[l.id] = reviewCode(l)
    writeFileSync(path, `${JSON.stringify(reviews, null, 1)}\n`)
    console.log(`Đã ghi nhận ${chosen.length - bad.size} bài đạt.`)
  }
  // Cảnh báo chỉ hiện khi xem một nhóm bài, để lần chạy chung khỏi lặp lại điều đã cân nhắc.
  for (const f of range ? findings : errors)
    console.log(`${f.level === 'error' ? 'LỖI ' : 'xem '} #${f.id} ${f.message}`)
  const pending = chosen.filter((l) => reviews[l.id] !== reviewCode(l)).map((l) => `#${l.id}`)
  if (pending.length > 0) console.log(`Chưa rà soát hoặc đã sửa sau khi rà: ${pending.join(', ')}`)
  console.log(`${id}: ${chosen.length} bài, ${errors.length} lỗi, ${pending.length} bài chờ rà soát.`)
  if (errors.length > 0 || pending.length > 0) failed = true
}

for (const { id, status, kind } of readCollections()) {
  if (status !== 'ready' || (collection && collection !== id)) continue
  if (kind === 'words')
    review(id, {
      lessons: readWords(id).lessons,
      sheet: wordSheet,
      english: wordSentences,
      check: checkWordQuality,
      repeats: (all) => findRepeats(all.map((l) => ({ id: l.id, sentences: wordSentences(l) }))),
    })
  else if (kind === 'grammar') {
    const { lessons, topics } = readGrammar(id)
    const levels = new Map(topics.map((t) => [t.id, t.level]))
    review(id, {
      lessons,
      sheet: grammarSheet,
      english: grammarSentences,
      check: (l) => checkGrammarQuality(levels.get(l.id) ?? 'A', l),
      repeats: (all) => findRepeats(all.map((l) => ({ id: l.id, sentences: grammarSentences(l) }))),
    })
  } else
    review(id, {
      lessons: readCollection(id).lessons,
      sheet,
      english: englishSentences,
      check: checkQuality,
      repeats: checkRepeats,
    })
}
if (failed) process.exitCode = 1
