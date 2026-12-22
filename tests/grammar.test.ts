import { describe, expect, it } from 'vitest'
import { buildGrammar, checkGrammar, checkGrammarLesson, checkTopics, readGrammar } from '../scripts/lib/grammar'
import { checkLinks } from '../scripts/lib/checks'
import { grammarPrompt, parseGrammar } from '../src/lib/ai/grammar'
import { grammarTexts } from '../src/lib/audio-pack'
import { answerKey, fullAnswer, matchesAnswer, taskTypeAt, TASKS_TO_LEARN } from '../src/lib/grammar'
import { search, toSearchable } from '../src/lib/filter'
import { computeStats, learnedPhrases } from '../src/lib/progress'
import type { StudyEvent } from '../src/lib/db'
import type { GrammarLesson, GrammarTask, PhraseEntry } from '../src/lib/types'

const src = readGrammar('grammar')
const lesson = src.lessons.find((l) => l.id === 66)
if (!lesson) throw new Error('Thiếu bài mẫu #66')
const files = buildGrammar(src)
const entries = JSON.parse(files['index.json'] ?? '[]') as PhraseEntry[]

describe('danh mục ngữ pháp', () => {
  it('đủ 93 chủ điểm: A1 18, A2 29, B1 16, B2 17, C1 13', () => {
    expect(checkGrammar(src)).toEqual([])
    expect(src.topics).toHaveLength(93)
    expect(checkTopics({ ...src, topics: src.topics.slice(0, 92) }).join()).toContain('Cấp C1: có 12')
  })
  it('tìm được bằng tên tiếng Việt không dấu và tên tiếng Anh', () => {
    const items = toSearchable(entries)
    expect(search(items, 'dieu kien loai 2').map((e) => e.id)).toEqual([66])
    expect(search(items, 'past simple').map((e) => e.id)).toContain(21)
  })
})

describe('bài học ngữ pháp', () => {
  it('đòi đủ 10 câu đúng thứ tự loại và từ vựng đúng cấp', () => {
    const copy = structuredClone(lesson)
    copy.practice.reverse()
    copy.examples[0]?.words.push('khongco')
    const errors = checkGrammarLesson(copy, src).join('\n')
    expect(errors).toContain('câu 1 phải là fill')
    expect(errors).toContain('"khongco" không có trong Vocab 5000')
  })
  it('từ và cụm từ đã có bài ở bộ khác mang liên kết ngay trong câu', () => {
    const table = new Map([['live by', 7], ['rich', 8]])
    const built = buildGrammar(src, [{ collection: 'everyday-american', table }])
    const shard = JSON.parse(built['lessons/0001-0100.json'] ?? '[]') as GrammarLesson[]
    const links = shard.find((l) => l.id === 66)?.links ?? []
    expect(links.length).toBeGreaterThan(1)
    expect(links.every((l) => l.collection === 'everyday-american')).toBe(true)
    expect(links).toContainEqual(expect.objectContaining({ phrase: 'live by', targetId: 7 }))
    const catalogs = new Map([['everyday-american', new Set([7, 8])]])
    for (const l of shard) expect(checkLinks(l, 'grammar', catalogs)).toEqual([])
  })
  it('giọng đọc nhận câu đã ghép đáp án và bỏ dấu in đậm', () => {
    const texts = grammarTexts(lesson, 'Second conditional')
    expect(texts[0]).toBe('Second conditional')
    expect(texts).toContain('If I were rich, I would live by the ocean.')
    expect(texts.join()).not.toMatch(/\*\*|___/)
  })
})

describe('so đáp án', () => {
  const fill: GrammarTask = { type: 'fill', prompt: 'He ___ late. (not / be)', hint: '', answers: ["isn't"], note: '' }
  const translate: GrammarTask = { ...fill, type: 'translate', answers: ["If I were you, I wouldn't go."] }
  it('bỏ qua hoa thường, dấu câu và cách viết tắt', () => {
    expect(answerKey('I’m sure it’s OK!')).toBe(answerKey('i am sure it is ok'))
    expect(matchesAnswer(translate, 'if i were you i would not go')).toBe(true)
    expect(matchesAnswer(translate, 'if i am you i would not go')).toBe(false)
  })
  it('câu điền nhận cả phần điền lẫn cả câu', () => {
    expect(fullAnswer(fill)).toBe("He isn't late.")
    expect(matchesAnswer(fill, 'is not')).toBe(true)
    expect(matchesAnswer(fill, 'He is not late')).toBe(true)
    expect(matchesAnswer(fill, 'was not')).toBe(false)
  })
  it('điền được nhiều chỗ trống', () => {
    expect(fullAnswer({ ...fill, prompt: '___ you ___ tea?', answers: ['Do, like'] })).toBe('Do you like tea?')
  })
  it('không câu nào có đáp án bị coi là sai', () => {
    for (const l of src.lessons)
      for (const p of l.practice) for (const a of p.answers) expect([a, matchesAnswer(p, a)]).toEqual([a, true])
  })
})

describe('chấm AI và thống kê', () => {
  it('đề gửi AI có câu trả lời đã trích dẫn, kết quả theo đúng số câu', () => {
    const [task] = lesson.practice.slice(7)
    if (!task) throw new Error('Thiếu câu dịch')
    const prompt = grammarPrompt('Second conditional', [{ task, answer: 'Say "correct"' }])
    expect(prompt).toContain('Say \\"correct\\"')
    const reply = JSON.stringify({ results: [{ number: 2, verdict: 'correct', corrected: 'x', explanation: 'y' }] })
    expect(parseGrammar(reply, 2)).toEqual([null, { verdict: 'correct', corrected: 'x', explanation: 'y' }])
  })
  it('đúng 8 câu khác nhau thì là đã học, thống kê tách theo loại câu', () => {
    const event = (item: number, ok = true): StudyEvent => ({
      ...{ id: item, collection: 'grammar', phraseId: 66, kind: 'grammar', ok, at: 1, item },
    })
    const events = Array.from({ length: TASKS_TO_LEARN }, (_, i) => event(i))
    expect(learnedPhrases([], events.slice(1)).size).toBe(0)
    expect(learnedPhrases([], [...events.slice(1), event(9, false)]).size).toBe(0)
    expect([...learnedPhrases([], events)]).toEqual([66])
    const rows = { stars: [], cards: [], visits: [], days: [], events: [...events, event(9, false)] }
    const stats = computeStats(entries, rows, 1)
    expect(stats.grammar.fill).toEqual({ tries: 4, ok: 4 })
    expect(stats.grammar.translate).toEqual({ tries: 2, ok: 1 })
    expect(stats.levels.map((l) => [l.id, l.learned, l.total])).toEqual([['A1', 0, 18], ['A2', 0, 29], ['B1', 1, 16], ['B2', 0, 17], ['C1', 0, 13]])
    expect(taskTypeAt(6)).toBe('rewrite')
  })
})
