// Dịch bản nháp dạng dòng thành JSON bài học ngữ pháp.
//   npx tsx scripts/content/compile-grammar.ts nhap.txt data-src/grammar/lessons/01-10.json
// Định dạng mô tả ở docs/QUALITY.md.
import { readFileSync, writeFileSync } from 'node:fs'
import type { GrammarLessonSource, GrammarTaskType, TheoryBlock } from '../../src/lib/types'

const [input, output] = process.argv.slice(2)
if (!input || !output) throw new Error('Cần đường dẫn bản nháp và file JSON đầu ra')

const lessons: GrammarLessonSource[] = []
const list = (s: string | undefined) => (s ?? '').split(/\s*;;\s*/).filter(Boolean)
const TASKS: Record<string, GrammarTaskType> = { pf: 'fill', pr: 'rewrite', pt: 'translate' }

readFileSync(input, 'utf8')
  .split('\n')
  .forEach((raw, n) => {
    const line = raw.trim()
    if (!line) return
    const fail = (why: string): never => {
      throw new Error(`${input}:${n + 1}: ${why}: ${line}`)
    }
    if (line.startsWith('#')) {
      lessons.push({
        id: Number(line.slice(1)),
        goal: '',
        before: [],
        next: [],
        sections: [],
        examples: [],
        mistakes: [],
        tip: '',
        practice: [],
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
    const add = (block: TheoryBlock) => (l.sections.at(-1) ?? fail('chưa có dòng s')).blocks.push(block)
    const ids = () => rest.split(/\s*,\s*/).map(Number)
    switch (tag) {
      case 'goal':
        l.goal = rest
        break
      case 'pre':
        l.before = ids()
        break
      case 'next':
        l.next = ids()
        break
      case 's':
        l.sections.push({ title: rest, blocks: [] })
        break
      case 'f':
        add({ kind: 'formula', text: rest })
        break
      case 't':
        add({ kind: 'text', text: rest })
        break
      case 'ok':
        add({ kind: 'note', text: rest })
        break
      case 'e':
        add({ kind: 'example', en: cell(0), vi: cell(1) })
        break
      case 'h':
        add({ kind: 'table', head: cells, rows: [] })
        break
      case 'r': {
        const table = l.sections.at(-1)?.blocks.at(-1)
        if (table?.kind === 'table') table.rows.push(cells)
        else fail('chưa có dòng h')
        break
      }
      case 'x':
        l.examples.push({
          en: cell(0),
          vi: cell(1),
          grammar: { structure: cell(2), points: list(cell(3)) },
          words: (cells[4] ?? '').split(/\s*,\s*/).filter(Boolean),
        })
        break
      case 'w':
        l.mistakes.push({ wrong: cell(0), right: cell(1), why: cell(2) })
        break
      case 'tip':
        l.tip = rest
        break
      case 'pf':
      case 'pr':
      case 'pt':
        l.practice.push({
          type: TASKS[tag] ?? fail('loại câu lạ'),
          prompt: cell(0),
          hint: cell(1),
          answers: list(cell(2)),
          note: cell(3),
        })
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
