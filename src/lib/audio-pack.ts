import { fullAnswer, plain } from './grammar'
import { speakable } from './text'
import type { GrammarLessonSource, LessonSource, WordLessonSource } from './types'
import type { Gender } from './voices'
import { senseSentences } from './words'

export const wordTexts = (l: WordLessonSource): string[] => [
  ...new Set([l.word, ...l.senses.flatMap(senseSentences)].map(speakable)),
]

/** Câu có nút loa của một chủ điểm ngữ pháp; `name` là tên tiếng Anh của chủ điểm. */
export const grammarTexts = (l: GrammarLessonSource, name: string): string[] => [
  ...new Set(
    [
      name,
      ...l.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === 'example' ? [plain(b.en)] : []))),
      ...l.examples.map((x) => x.en),
      ...l.mistakes.map((m) => plain(m.right)),
      ...l.practice.map(fullAnswer),
    ].map(speakable),
  ),
]

/** Mọi câu tiếng Anh có nút loa trong một bài, đúng chữ sẽ đưa cho giọng đọc. */
export function lessonTexts(l: LessonSource): string[] {
  const all = [
    l.phrase,
    ...l.explanation.usagePatterns.map((u) => u.example.en),
    ...l.examples.map((x) => x.en),
    ...l.extraExamples.map((x) => x.en),
    ...l.dialogues.flatMap((d) => d.lines.map((line) => line.en)),
    ...l.practice.rewrite.flatMap((r) => [r.prompt, r.sampleAnswer]),
    ...l.practice.sampleSentences,
  ]
  return [...new Set(all.map(speakable))]
}

export const packName = (id: number, gender: Gender) =>
  `${String(id).padStart(4, '0')}-${gender === 'female' ? 'f' : 'm'}.bin`

/**
 * Một gói âm thanh gồm mọi câu của một bài với một giọng: 4 byte độ dài phần mô tả
 * (little-endian), phần mô tả JSON `{ câu: [vị trí, độ dài] }`, rồi các đoạn mp3 nối nhau.
 * Gộp như vậy để 2.106 bài không vượt giới hạn 20.000 file của Cloudflare.
 */
export function readPack(buffer: ArrayBuffer): Map<string, Uint8Array<ArrayBuffer>> {
  const size = new DataView(buffer).getUint32(0, true)
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Record<
    string,
    [number, number]
  >
  return new Map(
    Object.entries(index).map(([text, [at, length]]) => [
      text,
      new Uint8Array(buffer, 4 + size + at, length),
    ]),
  )
}
