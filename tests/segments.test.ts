import { describe, expect, it } from 'vitest'
import { ownForms, segment } from '../src/lib/segments'

describe('cắt câu để gắn liên kết', () => {
  it('ghép lại luôn ra đúng câu gốc', () => {
    const text = '"Watch out!" That car almost ran over the dog.'
    const parts = segment(text, [{ phrase: 'Watch out', targetId: 2097 }], ownForms('run over', ['ran over (quá khứ)']))
    expect(parts.map((p) => p.text).join('')).toBe(text)
    expect(parts.filter((p) => p.link).map((p) => [p.text, p.link?.targetId])).toEqual([['Watch out', 2097]])
    expect(parts.filter((p) => p.own)).toEqual([{ text: 'ran over', own: true }])
  })
  it('không cắt giữa một từ', () => {
    expect(segment('The runouts', [{ phrase: 'run', targetId: 1 }])).toEqual([{ text: 'The runouts' }])
  })
  it('đoạn dài được ưu tiên khi chồng nhau', () => {
    const links = [
      { phrase: 'run out', targetId: 5 },
      { phrase: 'run out of steam', targetId: 9 },
    ]
    expect(segment('I run out of steam', links)).toEqual([
      { text: 'I ' },
      { text: 'run out of steam', link: links[1] },
    ])
  })
  it('tô cụm đang học không phân biệt hoa/thường và dấu nháy cong', () => {
    expect(segment('Sorry, I’m broke.', [], ownForms("I'm broke", []))[1]).toEqual({
      text: 'I’m broke',
      own: true,
    })
  })
})
