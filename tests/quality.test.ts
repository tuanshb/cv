import { describe, expect, it } from 'vitest'
import {
  checkQuality,
  checkRepeats,
  ipaMatches,
  keyForms,
  misspelledEnglish,
  misspelledVietnamese,
  reviewCode,
  usesPhrase,
} from '../scripts/lib/quality'
import { readCollection } from '../scripts/lib/source'

const lesson = (id: number) => {
  const l = readCollection('everyday-american').lessons.find((x) => x.id === id)
  if (!l) throw new Error(`Thiếu bài #${id}`)
  return structuredClone(l)
}
const uses = (phrase: string, text: string) =>
  usesPhrase(text, keyForms({ phrase, forms: { variants: [], grammarNote: null } }))

describe('nhận ra cụm trong câu', () => {
  it('nhận dạng chia và dạng tách', () => {
    expect(uses('hang out', 'We hung out all night.')).toBe(true)
    expect(uses('cut off', "Please don't cut her off.")).toBe(true)
    expect(uses('have someone over', "We're having my parents over.")).toBe(true)
    expect(uses("can't believe one's eyes", "She couldn't believe her eyes.")).toBe(true)
  })
  it('không nhận câu thiếu một phần của cụm', () => {
    expect(uses('hang out', 'Hang the picture here.')).toBe(false)
    expect(uses('look up to somebody', 'I looked at him.')).toBe(false)
  })
})

describe('chính tả và phiên âm', () => {
  it('bắt lỗi chính tả hai thứ tiếng', () => {
    expect(misspelledEnglish('I recieved it.')).toEqual(['recieved'])
    expect(misspelledVietnamese('Tôi hoà thuận, hòa đồng.')).toEqual([])
    expect(misspelledVietnamese('Tôi đứng ngiêng.')).toEqual(['ngiêng'])
  })
  it('đối chiếu phiên âm với từ điển, bỏ qua khác biệt vô hại', () => {
    expect(ipaMatches('sooner', 'ˈsunər')).toBe(true)
    expect(ipaMatches('sooner', 'ˈsuːnɚ')).toBe(true)
    expect(ipaMatches('sleep', 'slɪp')).toBe(false)
    expect(ipaMatches('zzxq', 'z')).toBeNull()
  })
})

describe('luật chất lượng', () => {
  const errors = (l: ReturnType<typeof lesson>) =>
    checkQuality(l)
      .filter((f) => f.level === 'error')
      .map((f) => f.message)

  it('bài đã duyệt không có lỗi', () => expect(errors(lesson(13))).toEqual([]))
  it('bắt đề viết lại đã chứa cụm và ví dụ quên dùng cụm', () => {
    const l = lesson(13)
    const [r] = l.practice.rewrite
    const [x] = l.examples
    if (!r || !x) throw new Error('bài mẫu thiếu nội dung')
    r.prompt = 'He did it in no time.'
    x.en = "Don't worry, we'll be there soon."
    expect(errors(l).join('\n')).toMatch(/không dùng cụm[^]*đề 1 đã chứa cụm/)
  })
  it('cảnh báo khi tên thì không khớp câu', () => {
    const l = lesson(13)
    const [x] = l.examples
    if (!x) throw new Error('bài mẫu thiếu ví dụ')
    x.grammar.structure = 'Quá khứ đơn'
    expect(checkQuality(l).some((f) => f.message.includes('có thể không khớp'))).toBe(true)
  })
  it('bắt câu lặp giữa hai bài', () => {
    const a = lesson(13)
    const b = { ...lesson(14), practice: { ...a.practice } }
    expect(checkRepeats([a, b]).some((f) => f.level === 'error')).toBe(true)
  })
  it('sửa một chữ thì mã rà soát đổi', () => {
    const l = lesson(13)
    const before = reviewCode(l)
    l.explanation.core += '.'
    expect(reviewCode(l)).not.toBe(before)
  })
})
