import type { Grammar, LessonSource, WordLessonSource } from '../../src/lib/types'
import { MAX_TOPICS, tagSentence } from './tagger'

/** Ghi chủ điểm vào phần giải thích ngữ pháp; bài nguồn đã ghi sẵn thì giữ nguyên. */
function tagged(grammar: Grammar, sentences: string[]): Grammar {
  if (grammar.topics) return grammar
  const tags = sentences.map(tagSentence)
  // Lấy chủ điểm chính của từng câu trước, rồi mới tới chủ điểm phụ.
  const topics = [...new Set([...tags.flatMap((t) => t.slice(0, 1)), ...tags.flatMap((t) => t.slice(1))])].slice(0, MAX_TOPICS)
  return topics.length > 0 ? { ...grammar, topics } : grammar
}

const example = <T extends { en: string; grammar: Grammar }>(x: T): T => ({ ...x, grammar: tagged(x.grammar, [x.en]) })

function practice<T extends { sampleAnswer: string; grammarTopics?: number[] }>(item: T): T {
  const topics = item.grammarTopics ?? tagSentence(item.sampleAnswer)
  return topics.length > 0 ? { ...item, grammarTopics: topics } : item
}

/** Chủ điểm chính của các câu ví dụ, mỗi chủ điểm một lần. */
export const lessonTopics = (grammars: Grammar[]): number[] =>
  [...new Set(grammars.flatMap((g) => g.topics?.slice(0, 1) ?? []))].sort((a, b) => a - b)

export function tagPhraseLesson<L extends LessonSource>(l: L) {
  const lesson = {
    ...l,
    explanation: {
      ...l.explanation,
      usagePatterns: l.explanation.usagePatterns.map((u) => ({ ...u, example: example(u.example) })),
    },
    examples: l.examples.map(example),
    extraExamples: l.extraExamples.map(example),
    dialogues: l.dialogues.map((d) => ({ ...d, grammar: tagged(d.grammar, d.lines.map((line) => line.en)) })),
    practice: { ...l.practice, rewrite: l.practice.rewrite.map(practice) },
  }
  const topics = lessonTopics([
    ...lesson.explanation.usagePatterns.map((u) => u.example.grammar),
    ...lesson.examples.map((x) => x.grammar),
    ...lesson.extraExamples.map((x) => x.grammar),
  ])
  return { lesson, topics }
}

export function tagWordLesson<L extends WordLessonSource>(l: L) {
  const lesson = {
    ...l,
    senses: l.senses.map((s) => ({ ...s, examples: s.examples.map(example), practice: s.practice.map(practice) })),
  }
  return { lesson, topics: lessonTopics(lesson.senses.flatMap((s) => s.examples.map((x) => x.grammar))) }
}
