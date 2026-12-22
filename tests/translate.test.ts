import { expect, it } from 'vitest'
import { parseTranslation, parseTranslations, translatePrompt } from '../src/lib/ai/translate'
import { mergeProgress, readBackup, toBackup } from '../src/lib/backup'
import type { StudyEvent } from '../src/lib/db'
import { learnedPhrases, practiceItem } from '../src/lib/progress'

const reply = {
  verdict: 'correct',
  usedTargetWord: true,
  corrected: 'I messed up.',
  highlights: ['messed'],
  explanation: 'Tốt.',
  sampleAnswer: 'I messed up.',
  alsoCorrect: [],
}
const task = { word: 'mess', meaning: 'làm hỏng', partOfSpeech: 'động từ', promptVi: 'Tôi làm hỏng rồi.', sample: 'I messed up.' }

it('đọc kết quả đúng hợp đồng JSON', () => {
  expect(parseTranslation(JSON.stringify(reply))).toEqual(reply)
  expect(() => parseTranslation('{"verdict":"maybe"}')).toThrow('thiếu kết luận')
})
it('không dùng từ đích thì không thể là đúng', () => {
  expect(parseTranslation(JSON.stringify({ ...reply, usedTargetWord: false })).verdict).toBe('incorrect')
})
it('chấm nhiều câu một lần, câu bị bỏ sót là null', () => {
  const results = parseTranslations(JSON.stringify({ results: [{ number: 2, ...reply }] }), 2)
  expect(results).toEqual([null, reply])
  expect(translatePrompt([{ ...task, answer: 'a' }, { ...task, answer: 'b' }])).toContain('Exercise 2')
  expect(translatePrompt([{ ...task, answer: 'a' }])).not.toContain('Exercise')
})

const event = (item: number, ok = true): StudyEvent => ({ id: item, collection: 'vocab-5000', phraseId: 5, kind: 'translate', ok, at: item, item })
it('đã học khi dịch đúng đủ ba câu của cùng một nghĩa', () => {
  const of = (senseNo: number) => [0, 1, 2].map((i) => event(practiceItem(senseNo, i)))
  expect(learnedPhrases([], of(2))).toEqual(new Set([5]))
  expect(learnedPhrases([], [...of(1).slice(1), ...of(2).slice(1)])).toEqual(new Set())
  expect(learnedPhrases([], [event(0), event(1), event(2, false)])).toEqual(new Set())
})
it('sao lưu giữ lịch ôn và lượt dịch câu', () => {
  const card = { key: 'vocab-5000:5', collection: 'vocab-5000', phraseId: 5, remembered: true, reviews: 1, misses: 0, reviewedAt: 1, dueAt: 9, interval: 3, firstAt: 1 }
  const rows = { stars: [], cards: [card], events: [event(1)], visits: [], days: [] }
  const file = readBackup(JSON.stringify(toBackup(rows, new Date(0))))
  expect(file.cards).toEqual([card])
  expect(mergeProgress({ ...rows, cards: [], events: [] }, file).events).toHaveLength(1)
})
