// Dịch bản nháp dạng dòng (gọn, dễ soạn và dễ sửa) thành JSON bài học.
//   npx tsx scripts/content/compile.ts nhap.txt data-src/everyday-american/lessons/0011-0020.json
// Định dạng mô tả ở docs/QUALITY.md.
import { readFileSync, writeFileSync } from 'node:fs'
import type { Example, LessonSource } from '../../src/lib/types'
import { readCollection } from '../lib/source'

const REGISTERS: Record<string, string> = {
  F: 'trang trọng',
  N: 'trung tính',
  I: 'thân mật',
  S: 'tiếng lóng',
  V: 'thô tục nhẹ',
  X: 'thô tục',
}

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Cần đường dẫn bản nháp và file JSON đầu ra')

const seeds = new Map(readCollection('everyday-american').phrases.map((p) => [p.id, p]))
const lessons: LessonSource[] = []
let last: LessonSource | undefined
const list = (s: string | undefined) => (s ?? '').split(/\s*;;\s*/).filter(Boolean)

readFileSync(input, 'utf8')
  .split('\n')
  .forEach((raw, n) => {
    const line = raw.trim()
    if (!line) return
    const fail = (why: string): never => {
      throw new Error(`${input}:${n + 1}: ${why}: ${line}`)
    }
    if (line.startsWith('#')) {
      const seed = seeds.get(Number(line.slice(1))) ?? fail('không có id này')
      const { id, phrase, level, type, situations, alias_ids } = seed
      last = {
        ...{ id, phrase, level, type, situations, alias_ids },
        pronunciation: { ipa: '', ipaTokens: [], stressNote: null },
        meanings: [],
        explanation: {
          core: '',
          usagePatterns: [],
          context: null,
          nuances: [],
          commonMistakes: [],
          contrasts: [],
          origin: null,
        },
        related: { synonyms: [], antonyms: [], collocations: [] },
        forms: { variants: [], grammarNote: null },
        examples: [],
        extraExamples: [],
        dialogues: [],
        practice: { rewrite: [], sampleSentences: [] },
        quality: { confidence: 'high', flags: [] },
      }
      lessons.push(last)
      return
    }
    const l = last ?? fail('chưa có dòng #id')
    const space = line.indexOf(' ')
    const tag = line.slice(0, space)
    const rest = line.slice(space + 1).trim()
    const cells = rest.split(/\s*\|\s*/)
    const cell = (i: number) => cells[i] || fail(`thiếu ô ${i + 1}`)
    const example = (): Example => ({
      en: cell(0),
      vi: cell(1),
      grammar: { structure: cell(2), points: list(cell(3)) },
    })
    const e = l.explanation
    switch (tag) {
      case 'ipa': {
        const tokens = cell(0)
          .split(/\s+/)
          .map((t) => {
            const at = t.lastIndexOf(':')
            if (at < 1) fail(`thiếu phiên âm của "${t}"`)
            return { word: t.slice(0, at), ipa: t.slice(at + 1).replaceAll('_', ' ') }
          })
        const ipa = `/${tokens.map((t) => t.ipa).join(' ')}/`
        l.pronunciation = { ipa, ipaTokens: tokens, stressNote: cells[1] || null }
        break
      }
      case 'm':
        l.meanings.push({
          vi: cell(0),
          register: REGISTERS[cell(1)] ?? fail('nhãn sắc thái lạ'),
          note: cells[2] || null,
        })
        break
      case 'core':
        e.core = rest
        break
      case 'u':
        e.usagePatterns.push({
          pattern: cell(0),
          note: cell(1),
          example: { en: cell(2), vi: cell(3), grammar: { structure: cell(4), points: list(cell(5)) } },
        })
        break
      case 'ctx':
        e.context = rest
        break
      case 'nu':
        e.nuances.push(rest)
        break
      case 'mi':
        e.commonMistakes.push(rest)
        break
      case 'co':
        e.contrasts.push({ phrase: cell(0), difference: cell(1) })
        break
      case 'or':
        e.origin = rest
        break
      case 'sy':
        l.related.synonyms.push({ phrase: cell(0), nuance: cell(1) })
        break
      case 'an':
        l.related.antonyms.push({ phrase: cell(0), nuance: cell(1) })
        break
      case 'cl':
        l.related.collocations = list(rest)
        break
      case 'fv':
        l.forms.variants = list(rest)
        break
      case 'fg':
        l.forms.grammarNote = rest
        break
      case 'x':
        ;(l.examples.length < 3 ? l.examples : l.extraExamples).push(example())
        break
      case 'd':
        l.dialogues.push({
          context: cell(0),
          lines: [],
          grammar: { structure: cell(1), points: list(cell(2)) },
        })
        break
      case 'A':
      case 'B':
        ;(l.dialogues.at(-1) ?? fail('chưa có dòng d')).lines.push({
          speaker: tag,
          en: cell(0),
          vi: cell(1),
        })
        break
      case 'r':
        l.practice.rewrite.push({ prompt: cell(0), hint: cell(1), sampleAnswer: cell(2) })
        break
      case 's':
        l.practice.sampleSentences.push(rest)
        break
      case 'q':
        l.quality = { confidence: cell(0) as 'medium' | 'low', flags: list(cell(1)) }
        break
      default:
        fail('không hiểu dòng')
    }
  })

writeFileSync(output, `${JSON.stringify(lessons, null, 1)}\n`)
console.log(`${output}: ${lessons.length} bài`)
