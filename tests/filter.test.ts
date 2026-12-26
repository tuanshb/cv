import { describe, expect, it } from 'vitest'
import { readCollection } from '../scripts/lib/source'
import { applyFilters, facetCounts, NO_FILTERS, search, toSearchable } from '../src/lib/filter'
import { pageInfo } from '../src/lib/pagination'
import { fold, speakable } from '../src/lib/text'

const entries = readCollection('everyday-american').phrases.map((p) => ({
  ...p,
  meanings: p.meanings_seed,
}))
const items = toSearchable(entries)
const ids = (q: string) => search(items, q).map((e) => e.id)
const none = new Set<number>()

describe('tìm kiếm', () => {
  it('không phân biệt dấu và hoa/thường', () => {
    expect(ids('di choi')).toEqual(ids('Đi Chơi'))
    expect(ids('di choi')).toContain(1)
    expect(ids('RUN OVER')).toEqual([1073])
  })
  it('hiểu dấu nháy cong của bàn phím iPhone', () => {
    expect(ids('I’m broke')).toEqual(ids("I'm broke"))
    expect(ids('I’m broke')).toContain(4)
  })
  it('từ khoá rỗng trả về đủ danh sách', () => {
    expect(ids('  ')).toHaveLength(2106)
  })
  it('số đã gộp dẫn về cụm chính', () => {
    expect(ids('602')).toEqual([483])
    expect(ids('#881')).toEqual([880])
    expect(ids('24/7')).toHaveLength(1)
  })
  it('fold xử lý chữ đ và dấu tổ hợp', () => {
    expect(fold('Đường  ĐI')).toBe('duong di')
  })
})

describe('lọc và số đếm', () => {
  it('khớp số liệu chính thức khi chưa lọc', () => {
    const c = facetCounts(entries, NO_FILTERS, none)
    expect(c.level).toEqual({ all: 2106, by: { A: 513, B: 966, C: 627 } })
    expect(c.type.by).toEqual({
      'phrasal-verb': 804,
      idiom: 691,
      slang: 138,
      collocation: 164,
      other: 309,
    })
    expect(Object.keys(c.situation.by)).toHaveLength(17)
  })
  it('số trên mỗi pill bằng số kết quả khi bấm vào pill đó', () => {
    const f = { level: 'B', type: 'idiom', situation: 'Tiền bạc', starred: false }
    const c = facetCounts(entries, f, none)
    for (const level of ['A', 'B', 'C'])
      expect(c.level.by[level] ?? 0).toBe(applyFilters(entries, { ...f, level }, none).length)
    for (const [type, n] of Object.entries(c.type.by))
      expect(n).toBe(applyFilters(entries, { ...f, type }, none).length)
    for (const [situation, n] of Object.entries(c.situation.by))
      expect(n).toBe(applyFilters(entries, { ...f, situation }, none).length)
    expect(c.level.all).toBe(applyFilters(entries, { ...f, level: null }, none).length)
  })
  it('lọc theo sao', () => {
    const stars = new Set([1, 1073])
    expect(applyFilters(entries, { ...NO_FILTERS, starred: true }, stars)).toHaveLength(2)
    expect(facetCounts(entries, { ...NO_FILTERS, level: 'B' }, stars).starred).toBe(1)
  })
})

describe('phân trang', () => {
  it('đổi số thẻ/trang vẫn giữ mục đang xem trong trang', () => {
    const info = pageInfo(2106, 100, 30)
    expect(info).toEqual({ page: 3, pageCount: 71, start: 90, end: 120 })
  })
  it('trang cuối và danh sách rỗng', () => {
    expect(pageInfo(2106, 99999, 50)).toEqual({ page: 42, pageCount: 43, start: 2100, end: 2106 })
    expect(pageInfo(0, 0, 50)).toEqual({ page: 0, pageCount: 1, start: 0, end: 0 })
  })
})

it('chữ đọc thành tiếng bỏ ký hiệu chỗ trống', () => {
  expect(speakable('count me in / count me out')).toBe('count me in, count me out')
  expect(speakable('cut down (on)')).toBe('cut down on')
  expect(speakable('~ is not all that ~')).toBe('is not all that')
  expect(speakable('24/7')).toBe('24/7')
})

it('lọc theo chủ điểm ngữ pháp và đếm số bài của từng chủ điểm', () => {
  const entry = (id: number, grammarTopics?: number[]) => ({
    id, phrase: `p${id}`, level: 'A', type: 't', situations: [], meanings: [], alias_ids: [], grammarTopics,
  })
  const list = [entry(1, [9, 66]), entry(2, [9]), entry(3)]
  expect(applyFilters(list, { ...NO_FILTERS, topic: 66 }, new Set()).map((e) => e.id)).toEqual([1])
  expect(facetCounts(list, NO_FILTERS, new Set()).topic.by).toEqual({ '9': 2, '66': 1 })
})
