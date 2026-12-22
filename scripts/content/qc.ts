// Kiểm soát chất lượng nội dung bài học, xem docs/QUALITY.md.
//   npm run qc                      kiểm tra mọi bài, báo cả bài chưa rà soát
//   npm run qc -- 11-50             chỉ các bài này, kèm cảnh báo
//   npm run qc -- --sheet 11-20     in bài ra dạng gọn để rà soát
//   npm run qc -- --approve 11-20   ghi nhận đã rà soát đạt
//   npm run qc -- --english 11-20   in câu tiếng Anh cho LanguageTool
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Example, LessonSource } from '../../src/lib/types'
import { checkQuality, checkRepeats, englishSentences, reviewCode } from '../lib/quality'
import { readCollection, readCollections, readJson, SRC_DIR } from '../lib/source'

const args = process.argv.slice(2)
const mode = args.find((a) => a.startsWith('--'))
const range = args.find((a) => /^\d+(-\d+)?$/.test(a))
const [from = 0, to = from] = range?.split('-').map(Number) ?? []
const wanted = (l: LessonSource) => !range || (l.id >= from && l.id <= to)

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

let failed = false
for (const { id, status } of readCollections()) {
  if (status !== 'ready') continue
  const lessons = readCollection(id).lessons.sort((a, b) => a.id - b.id)
  const chosen = lessons.filter(wanted)
  const path = join(SRC_DIR, id, 'reviews.json')
  const reviews = existsSync(path) ? readJson<Record<string, string>>(path) : {}

  if (mode === '--sheet') {
    for (const l of chosen) console.log(sheet(l))
    continue
  }
  if (mode === '--english') {
    for (const l of chosen) for (const s of englishSentences(l)) console.log(`#${l.id} ${s.at}\t${s.en}`)
    continue
  }

  const findings = [
    ...chosen.flatMap(checkQuality),
    ...checkRepeats(lessons).filter((f) => !range || (f.id >= from && f.id <= to)),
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
if (failed) process.exitCode = 1
