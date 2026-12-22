import { describe, expect, it } from 'vitest'
import { deckEntries, pickRound, rate, startRound } from '../src/lib/flashcards'
import { genderOf, pickVoice } from '../src/lib/voices'
import type { PhraseEntry } from '../src/lib/types'

const entry = (id: number, level = 'A', situations = ['x']): PhraseEntry => ({
  id, level, situations, phrase: `p${id}`, type: 'idiom', meanings: ['m'], alias_ids: [],
})

describe('lượt flashcard', () => {
  it('thẻ chưa nhớ gặp lại sau đúng 5 thẻ', () => {
    const r = rate(startRound([1, 2, 3, 4, 5, 6, 7, 8]), false)
    expect(r.queue).toEqual([2, 3, 4, 5, 6, 1, 7, 8])
    expect(r).toMatchObject({ misses: 1, remembered: 0, total: 8 })
  })
  it('còn ít hơn 5 thẻ thì xếp cuối, và thẻ cuối cùng vẫn phải nhớ mới xong', () => {
    expect(rate(startRound([1, 2, 3]), false).queue).toEqual([2, 3, 1])
    expect(rate(startRound([1]), false).queue).toEqual([1])
  })
  it('thẻ đã nhớ không hỏi lại trong lượt', () => {
    let r = startRound([1, 2])
    r = rate(rate(r, true), true)
    expect(r).toMatchObject({ queue: [], remembered: 2, total: 2 })
    expect(rate(r, true)).toBe(r)
  })
  it('hoàn tác trả lại đúng trạng thái trước', () => {
    const start = startRound([1, 2, 3])
    const second = rate(start, false)
    expect(rate(second, true).previous).toBe(second)
    expect(second.previous).toBe(start)
  })
})

describe('chọn thẻ', () => {
  const all = [entry(1), entry(2, 'B'), entry(3, 'A', ['y']), entry(4)]
  it('lọc theo cấp, tình huống và sao', () => {
    const ids = (d: Parameters<typeof deckEntries>[1]) => deckEntries(all, d, new Set([2, 4])).map((e) => e.id)
    expect(ids({ level: 'A', starred: false, situation: null })).toEqual([1, 3, 4])
    expect(ids({ level: null, starred: true, situation: null })).toEqual([2, 4])
    expect(ids({ level: 'A', starred: false, situation: 'y' })).toEqual([3])
  })
  it('ưu tiên thẻ chưa nhớ, nhớ hết thì ôn lại', () => {
    expect(pickRound(all, new Set([1, 3]), 10)).toEqual([2, 4])
    expect(pickRound(all, new Set([1, 2, 3, 4]), 2)).toEqual([1, 2])
    expect(pickRound([], new Set(), 10)).toEqual([])
  })
})

describe('chọn giọng', () => {
  const v = (name: string, lang = 'en-US') => ({ name, lang })
  it('nhận giới tính theo tên giọng', () => {
    expect(genderOf('Microsoft Zira - English (United States)')).toBe('female')
    expect(genderOf('Microsoft Guy Online (Natural)')).toBe('male')
    expect(genderOf('English Female')).toBe('female')
    expect(genderOf('English Male')).toBe('male')
    expect(genderOf('Trinoids')).toBeNull()
  })
  it('đúng giới tính trên iPhone, bỏ qua giọng Anh Anh', () => {
    const ios = [v('Daniel', 'en-GB'), v('Fred'), v('Samantha'), v('Aaron')]
    expect(pickVoice(ios, 'male')).toEqual({ voice: v('Aaron'), matched: true })
    expect(pickVoice(ios, 'female')).toEqual({ voice: v('Samantha'), matched: true })
  })
  it('không có giọng đúng giới tính thì vẫn đọc và báo là không khớp', () => {
    expect(pickVoice([v('Samantha', 'en_US')], 'male')).toEqual({ voice: v('Samantha', 'en_US'), matched: false })
    expect(pickVoice([v('Linh', 'vi-VN')], 'male')).toBeNull()
  })
})
