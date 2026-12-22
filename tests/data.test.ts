import { describe, expect, it } from 'vitest'
import { buildCollection } from '../scripts/lib/build'
import { checkLesson, checkLinks, checkPhrases } from '../scripts/lib/checks'
import { matchForms, variantForm } from '../src/lib/forms'
import { lessonForms } from '../scripts/lib/foreign'
import { buildFormTable, computeLinks, findLinks, type Field } from '../scripts/lib/links'
import { readCollection, shardName } from '../scripts/lib/source'
import type { LessonSource } from '../src/lib/types'

const src = readCollection('everyday-american')
const seed = src.phrases.find((p) => p.id === 1073)
const found = src.lessons.find((l) => l.id === 1073)
if (!found) throw new Error('Thiếu bài mẫu 1073')
const sample: LessonSource = found
const table = buildFormTable(src.phrases, src.lessons, src.overrides)

function withExample(en: string): LessonSource {
  const copy = structuredClone(sample)
  if (copy.examples[0]) copy.examples[0].en = en
  return copy
}
const linksIn = (en: string) =>
  computeLinks(withExample(en), table)
    .filter((l) => l.where === 'examples[0].en')
    .map((l) => [l.phrase, l.targetId])
const idOf = (phrase: string) => src.phrases.find((p) => p.phrase === phrase)?.id

describe('liên kết sang bộ khác', () => {
  const foreign = [
    { collection: 'vocab-5000', table: new Map([['mess', 5], ['car', 6]]) },
    { collection: 'grammar', table: new Map([['qua khu don', 21], ['used to', 34]]) },
  ]
  const find = (field: Omit<Field, 'where'>, own: string[] = []) =>
    findLinks([{ where: 'x', ...field }], { table, foreign, own: new Set(own), ownId: 1 }).map((l) => [
      l.phrase,
      l.collection ?? 'cùng bộ',
      l.targetId,
    ])
  it('từ trong câu mở bài của bộ khác, kể cả tên chủ điểm ngữ pháp', () => {
    expect(find({ text: 'He used to mess about, then sit in the car.' })).toEqual([
      ['used to', 'grammar', 34],
      ['mess', 'vocab-5000', 5],
      ['car', 'vocab-5000', 6],
    ])
  })
  it('chữ của chính bài đang học không mang liên kết', () => {
    expect(find({ text: 'What a mess!' }, ['mess'])).toEqual([])
  })
  it('văn xuôi tiếng Việt bỏ qua từ đơn, lời giải thích ngữ pháp chỉ nhận tên chủ điểm', () => {
    expect(find({ text: 'Từ mess ở quá khứ đơn.', kind: 'prose' })).toEqual([['quá khứ đơn', 'grammar', 21]])
    expect(find({ text: 'Quá khứ đơn, mess, cut down', kind: 'grammar' })).toEqual([['Quá khứ đơn', 'grammar', 21]])
  })
  it('cụm liên quan chỉ sang bộ khác khi trùng cả tên', () => {
    expect(find({ text: 'a big mess', kind: 'term' })).toEqual([])
    expect(find({ text: 'mess', kind: 'term' })).toEqual([['mess', 'vocab-5000', 5]])
  })
  it('chỉ mục đã có bài học mới nhận liên kết', () => {
    const written = new Set(src.lessons.map((l) => l.id))
    expect([...lessonForms({ id: 'everyday-american' }).values()].every((id) => written.has(id))).toBe(true)
    expect(lessonForms({ id: 'vocab-5000', kind: 'words' }).get('messed')).toBe(5)
    expect(lessonForms({ id: 'grammar', kind: 'grammar' }).get('used to')).toBe(34)
  })
})

describe('dạng khớp của tên cụm', () => {
  it.each([
    ['cut down (on)', ['cut down', 'cut down on']],
    ['follow up (with / on)', ['follow up', 'follow up with', 'follow up on']],
    ['count me in / count me out', ['count me in', 'count me out']],
    ['clock-in / clock-out', ['clock-in', 'clock-out']],
    ['drop off / drop-off', ['drop off', 'drop-off']],
    ['stamp/stomp on vs. step on', ['stamp on', 'stomp on', 'step on']],
    ['to talk trash / smack', ['to talk trash', 'talk trash', 'to talk smack', 'talk smack']],
    ['~ is not all that ~', ['is not all that']],
    ['come across something', ['come across']],
    ['24/7', ['24/7']],
  ])('%s', (phrase, forms) => {
    expect(matchForms(phrase).toSorted()).toEqual(forms.toSorted())
  })
  it('chỗ trống ở giữa hoặc cắt còn một từ thì không đoán', () => {
    expect(matchForms('tide someone over')).toEqual([])
    expect(matchForms('dump someone')).toEqual([])
    expect(matchForms('bounce (something) off (someone)')).toEqual([])
  })
  it('biến thể bỏ chú thích tiếng Việt', () => {
    expect(variantForm('ran over (quá khứ)')).toBe('ran over')
  })
})

describe('liên kết chéo', () => {
  it('bài run over khớp bản mẫu', () => {
    const links = computeLinks(sample, table)
    expect(links).toContainEqual({ phrase: 'Watch out', targetId: 2097, where: 'extraExamples[2].en' })
    expect(links).toContainEqual({ phrase: 'go over', targetId: 136, where: 'related.synonyms[0].phrase' })
    expect(links).toContainEqual({ phrase: 'wrap up', targetId: 1709, where: 'related.antonyms[0].phrase' })
    expect(links).toContainEqual({ phrase: 'run out', targetId: 5, where: 'explanation.contrasts[2].phrase' })
    expect(links.some((l) => l.targetId === 1073)).toBe(false)
  })
  it('cụm dài thắng cụm ngắn', () => {
    expect(linksIn('We will run out of steam soon.')).toEqual([
      ['run out of steam', idOf('run out of steam')],
    ])
  })
  it('không phân biệt hoa/thường và dấu câu quanh cụm', () => {
    expect(linksIn('"HANG OUT," she said.')).toEqual([['HANG OUT', 1]])
  })
  it('không gắn liên kết cho từ chung chung tách ra từ tên cụm có dấu /', () => {
    expect(linksIn('That car kept going, so I followed it.')).toEqual([])
  })
  it('không khớp vắt qua hai câu', () => {
    expect(linksIn('Go hang. Out you go.').some(([, id]) => id === 1)).toBe(false)
  })
  it('không đoán dạng chia động từ hay dạng tách', () => {
    const bare = buildFormTable(src.phrases, [], src.overrides)
    const at = (t: typeof table) =>
      computeLinks(withExample('He hung out here.'), t).filter((l) => l.where === 'examples[0].en')
    expect(at(bare)).toEqual([])
    // Có biến thể ghi tường minh trong bài #1 thì mới khớp.
    expect(at(table)).toEqual([{ phrase: 'hung out', targetId: 1, where: 'examples[0].en' }])
  })
  it('cụm đã gộp trỏ về id chính', () => {
    expect(linksIn('It came out of the blue.')).toContainEqual(['out of the blue', 633])
  })
})

describe('kiểm tra dữ liệu', () => {
  it('dữ liệu thật hợp lệ', () => {
    expect(checkPhrases(src.phrases, src.taxonomy)).toEqual([])
    expect(checkLesson(sample, seed)).toEqual([])
  })
  it('bắt bài sai', () => {
    const bad = structuredClone(sample)
    bad.examples.pop()
    bad.practice.rewrite.pop()
    if (bad.extraExamples[0]) bad.extraExamples[0].grammar.points = []
    const errors = checkLesson(bad, seed).join('\n')
    expect(errors).toContain('examples có 2 mục')
    expect(errors).toContain('practice.rewrite có 2 mục')
    expect(errors).toContain('extraExamples[0].grammar.points có 0 mục')
  })
  it('bài thiếu hẳn một nhánh vẫn ra lỗi rõ ràng', () => {
    const bad: Partial<LessonSource> = structuredClone(sample)
    delete bad.related
    expect(checkLesson(bad as LessonSource, seed).join()).toContain('thiếu trường bắt buộc')
  })
  it('bắt id trùng, alias sai và liên kết hỏng', () => {
    const [a, b] = src.phrases
    if (!a || !b) throw new Error('Danh mục rỗng')
    const errors = checkPhrases([a, { ...b, id: a.id }, { ...b, id: 9999, alias_ids: [a.id] }], src.taxonomy)
    expect(errors.some((e) => e.includes('id bị trùng'))).toBe(true)
    expect(errors.some((e) => e.includes('đang là id của một cụm khác'))).toBe(true)
    const links = [
      { phrase: 'Watch out', targetId: 602, where: 'extraExamples[2].en' },
      { phrase: 'nowhere', targetId: 5, where: 'examples[0].en' },
    ]
    const catalogs = new Map([['everyday-american', new Set(src.phrases.map((p) => p.id))]])
    expect(checkLinks({ ...sample, links }, 'everyday-american', catalogs)).toHaveLength(2)
    const foreign = { phrase: 'Watch out', targetId: 2097, collection: 'grammar', where: 'extraExamples[2].en' }
    expect(checkLinks({ ...sample, links: [foreign] }, 'everyday-american', catalogs).join()).toContain('không tồn tại')
  })
  it('chia shard theo khoảng id và cho kết quả ổn định', () => {
    expect([1, 100, 101, 1073, 2109].map(shardName)).toEqual([
      '0001-0100.json',
      '0001-0100.json',
      '0101-0200.json',
      '1001-1100.json',
      '2101-2200.json',
    ])
    expect(buildCollection(src)).toEqual(buildCollection(src))
    // Dựng toàn bộ dữ liệu hai lần, càng nhiều bài càng lâu
  }, 30_000)
})
