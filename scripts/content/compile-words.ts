// Dịch bản nháp dạng dòng thành JSON bài học của bộ Vocab 5000.
//   npx tsx scripts/content/compile-words.ts nhap.txt data-src/vocab-5000/lessons/0001-0010.json
// Định dạng mô tả ở docs/QUALITY.md.
import { readFileSync, writeFileSync } from 'node:fs'
import type { RelatedWord, WordLessonSource, WordSense } from '../../src/lib/types'
import { readWords } from '../lib/words'

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Cần đường dẫn bản nháp và file JSON đầu ra')

const seeds = new Map(readWords('vocab-5000').words.map((w) => [w.id, w]))
const lessons: WordLessonSource[] = []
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
      const { id, word, ipa, level, topics } = seeds.get(Number(line.slice(1))) ?? fail('không có id này')
      lessons.push({
        ...{ id, word, ipa, level, topics },
        pronunciation: { stressNote: null },
        senses: [],
        wordFamily: [],
        quality: { confidence: 'high', flags: [] },
      })
      return
    }
    const l = lessons.at(-1) ?? fail('chưa có dòng #id')
    const space = line.indexOf(' ')
    const tag = line.slice(0, space)
    const rest = line.slice(space + 1).trim()
    const cells = rest.split(/\s*\|\s*/)
    const cell = (i: number) => cells[i] || fail(`thiếu ô ${i + 1}`)
    const sense = (): WordSense => l.senses.at(-1) ?? fail('chưa có dòng n')
    const related = (): RelatedWord => ({ phrase: cell(0), nuance: cell(1), en: cell(2), vi: cell(3) })
    switch (tag) {
      case 'st':
        l.pronunciation.stressNote = rest
        break
      case 'forms':
        l.forms = list(rest)
        break
      case 'n':
        l.senses.push({
          senseNo: l.senses.length + 1,
          partOfSpeech: cell(0),
          meaningVi: cell(1),
          register: cell(2),
          image: { alt: '', prompt: '' },
          examples: [],
          extraExplanation: [],
          synonyms: [],
          antonyms: [],
          practice: [],
        })
        break
      case 'img':
        sense().image = { alt: cell(0), prompt: cell(1) }
        break
      case 'x':
        sense().examples.push({
          collocation: cell(0),
          collocationVi: cell(1),
          en: cell(2),
          vi: cell(3),
          grammar: { structure: cell(4), points: list(cell(5)) },
        })
        break
      case 'g':
        sense().extraExplanation.push({ title: cell(0), body: cell(1) })
        break
      case 'sy':
        sense().synonyms.push(related())
        break
      case 'an':
        sense().antonyms.push(related())
        break
      case 'p':
        sense().practice.push({
          promptVi: cell(0),
          hint: cell(1),
          sampleAnswer: cell(2),
          alsoCorrect: list(cells[3]),
        })
        break
      case 'fam':
        l.wordFamily.push({ word: cell(0), partOfSpeech: cell(1), meaningVi: cell(2) })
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
