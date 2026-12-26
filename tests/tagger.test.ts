import { describe, expect, it } from 'vitest'
import { fullAnswer, plain } from '../src/lib/grammar'
import { readGrammar } from '../scripts/lib/grammar'
import { MAX_TOPICS, tagSentence } from '../scripts/lib/tagger'
import { lessonTopics, tagWordLesson } from '../scripts/lib/topics'
import { readWords } from '../scripts/lib/words'

describe('gắn chủ điểm ngữ pháp', () => {
  it.each<[string, number]>([
    ['If I had more time, I would learn the piano.', 66],
    ['If it hadn’t rained, we could have gone camping.', 72],
    ['The problem can easily be fixed.', 62],
    ['I have been waiting for an hour.', 57],
    ['This bridge was built in 1990.', 38],
    ['She is taller than her brother.', 19],
    ['Never have I seen such a mess.', 86],
    ['You should see a doctor.', 30],
  ])('%s', (sentence, topic) => {
    expect(tagSentence(sentence)[0]).toBe(topic)
  })
  it('tối đa ba chủ điểm, câu quá ngắn thì không gắn', () => {
    expect(tagSentence('Good morning!')).toEqual([])
    expect(tagSentence('If it rains tomorrow, you should not have to walk to work.').length).toBeLessThanOrEqual(MAX_TOPICS)
  })
  // Ngưỡng này giữ cho việc sửa quy tắc không làm kết quả kém đi trên câu đã biết chủ điểm.
  it('tìm đúng chủ điểm ở phần lớn câu của bài ngữ pháp', () => {
    const src = readGrammar('grammar')
    const all = src.lessons.flatMap((l) =>
      [...l.examples.map((x) => x.en), ...l.practice.map((p) => plain(fullAnswer(p)))].map((s) => tagSentence(s).includes(l.id)),
    )
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.65)
  })
  it('chủ điểm ghi sẵn trong bài được giữ nguyên', () => {
    const mess = readWords('vocab-5000').lessons.find((l) => l.id === 5)
    if (!mess) throw new Error('Thiếu bài mẫu mess')
    const copy = structuredClone(mess)
    const first = copy.senses[0]?.examples[0]
    if (first) first.grammar.topics = [66]
    const { lesson, topics } = tagWordLesson(copy)
    expect(lesson.senses[0]?.examples[0]?.grammar.topics).toEqual([66])
    expect(topics).toContain(66)
    expect(lessonTopics([{ structure: '', points: [] }])).toEqual([])
  })
})
