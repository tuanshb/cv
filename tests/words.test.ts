import { describe, expect, it } from 'vitest'
import { buildWords, checkCatalog, checkWordLesson, checkWords, imageName, packImages, readWords, wordLinks } from '../scripts/lib/words'
import { wordTexts } from '../src/lib/audio-pack'
import type { PhraseEntry, WordLesson } from '../src/lib/types'
import { meaningPattern, phrasePattern, posLabel, split, targetPattern } from '../src/lib/words'

const src = readWords('vocab-5000')
const mess = src.lessons.find((l) => l.id === 5)
if (!mess) throw new Error('Thiếu bài mẫu mess')
const seed = src.words.find((w) => w.id === 5)
const byName = new Map(src.words.map((w) => [w.word.toLowerCase(), w.id]))
const strong = (text: string, pattern: RegExp | null) =>
  pattern ? split(text, pattern).filter((p) => p.strong).map((p) => p.text) : []

describe('danh mục Vocab 5000', () => {
  it('khớp số liệu đã chốt', () => {
    expect(checkWords(src)).toEqual([])
    expect(src.words).toHaveLength(4910)
    expect(src.taxonomy.topics).toHaveLength(27)
  })
  it('báo lỗi khi thiếu từ hoặc sai cấp', () => {
    const { taxonomy } = src
    expect(checkCatalog({ words: src.words.slice(1), taxonomy })).not.toEqual([])
    const words = src.words.map((w) => (w.id === 1 ? { ...w, level: 'C1' } : w))
    expect(checkCatalog({ words, taxonomy }).join()).toContain('Cấp A1: có 855')
  })
})

describe('bài học theo nghĩa', () => {
  it('bài mẫu mess đủ 3 nghĩa, hình nào vào đúng nghĩa đó', () => {
    expect(checkWordLesson(mess, seed)).toEqual([])
    expect(posLabel(mess.senses)).toBe('(n, v)')
    const shardOf = (images: typeof src.images) => {
      const shard = JSON.parse(buildWords({ ...src, images })['lessons/0001-0100.json'] ?? '[]') as WordLesson[]
      return shard.find((l) => l.id === 5)?.senses.map((s) => s.image.range)
    }
    expect(shardOf(new Map())).toEqual([undefined, undefined, undefined])
    const some = new Map([['0005-1.webp', new Uint8Array(3)], ['0005-3.webp', new Uint8Array(4)]])
    expect(shardOf(some)).toEqual([[0, 3], undefined, [3, 7]])
  })
  it('mọi nghĩa đều có hình và cắt gói ra lại đúng file hình', () => {
    for (const l of src.lessons) {
      const pack = packImages(l, src.images)
      for (const { senseNo } of l.senses) {
        const range = pack?.ranges.get(senseNo)
        const image = src.images.get(imageName(l.id, senseNo))
        if (!pack || !range || !image) throw new Error(`#${l.id} nghĩa ${senseNo} thiếu hình`)
        expect(Buffer.compare(pack.content.subarray(...range), image)).toBe(0)
        expect(String.fromCharCode(...image.subarray(8, 12))).toBe('WEBP')
      }
    }
  })
  it('phải giữ đúng số nghĩa của danh mục và 3 câu luyện', () => {
    const copy = structuredClone(mess)
    copy.senses.pop()
    copy.senses[0]?.practice.pop()
    const errors = checkWordLesson(copy, seed).join('\n')
    expect(errors).toContain('có 2 nghĩa, danh mục có 3')
    expect(errors).toContain('practice có 2 mục')
  })
  it('danh sách đánh dấu đúng từ đã có bài', () => {
    const index = JSON.parse(buildWords(src)['index.json'] ?? '[]') as PhraseEntry[]
    expect(index.filter((e) => e.hasLesson).map((e) => e.id)).toEqual(src.lessons.map((l) => l.id).sort((a, b) => a - b))
  })
  it('chỉ liên kết ở đồng nghĩa, trái nghĩa và họ từ', () => {
    const links = wordLinks(mess, byName)
    expect(links).toContainEqual({ phrase: 'ruin', targetId: byName.get('ruin'), where: 'senses[1].synonyms[0].phrase' })
    expect(links.every((l) => /^(senses\[\d\]\.(syn|ant)onyms|wordFamily)\[/.test(l.where))).toBe(true)
    expect(links.some((l) => l.targetId === 5)).toBe(false)
  })
  it('mỗi câu có loa chỉ cần một đoạn giọng đọc', () => {
    const texts = wordTexts(mess)
    expect(texts[0]).toBe('mess')
    expect(new Set(texts).size).toBe(texts.length)
  })
})

describe('tô đậm từ đích', () => {
  it.each([
    ['mess', [], 'Stop messing around, you messy kid.', ['messing']],
    ['face', [], 'He faced the facts about her face.', ['faced', 'face']],
    ['pretty', ['prettier'], 'A prettier dress', ['prettier']],
    ['supply', [], 'Supplies are low.', ['Supplies']],
    ['stop', [], 'It stopped.', ['stopped']],
    ['used to', [], 'I used to run.', ['used to']],
    ["o'clock", [], 'It is five o’clock.', ['o’clock']],
  ])('%s', (word, forms, text, found) => {
    expect(strong(text, targetPattern({ word, forms }))).toEqual(found)
  })
  it('bản dịch khớp một trong các cách nói của cụm', () => {
    expect(strong('Tôi làm hỏng bản báo cáo.', meaningPattern('làm hỏng, làm sai'))).toEqual(['làm hỏng'])
    expect(phrasePattern([' '])).toBeNull()
  })
})
