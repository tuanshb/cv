import type { GrammarTask, GrammarTaskType } from './types'

/** Mỗi chủ điểm có đúng 10 câu luyện, theo thứ tự này. */
export const TASK_COUNTS: Record<GrammarTaskType, number> = { fill: 4, rewrite: 3, translate: 3 }
export const TASKS = 10
/** Đúng từ chừng này câu khác nhau thì coi là đã học xong chủ điểm. */
export const TASKS_TO_LEARN = 8

export const TASK_LABELS: Record<GrammarTaskType, string> = {
  fill: 'Điền vào chỗ trống',
  rewrite: 'Viết lại câu theo gợi ý trong ngoặc',
  translate: 'Dịch sang tiếng Anh',
}

/** Loại của câu luyện theo số thứ tự trong bài, để đọc lại từ lịch sử học. */
export const taskTypeAt = (item: number): GrammarTaskType =>
  item < TASK_COUNTS.fill ? 'fill' : item < TASK_COUNTS.fill + TASK_COUNTS.rewrite ? 'rewrite' : 'translate'

/** Bỏ dấu in đậm. */
export const plain = (text: string) => text.replace(/\*\*/g, '')

const BLANK = /_{3,}/

/** Câu tiếng Anh hoàn chỉnh của đáp án; câu điền chỗ trống thì ghép đáp án vào đề. */
export function fullAnswer(task: GrammarTask): string {
  const [first = ''] = task.answers
  if (task.type !== 'fill') return first
  // Nhiều chỗ trống thì đáp án ghi lần lượt, cách nhau bằng dấu phẩy.
  const parts = first.split(/\s*,\s*/)
  const sentence = task.prompt.replace(/\s*\([^)]*\)/g, '')
  return parts.reduce((s, part) => s.replace(BLANK, part), sentence)
}

const SHORT: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'],
  [/\b(can't|cannot)\b/g, 'can not'],
  [/n't\b/g, ' not'],
  [/\bi'm\b/g, 'i am'],
  [/'re\b/g, ' are'],
  [/'ll\b/g, ' will'],
  [/'ve\b/g, ' have'],
  [/\blet's\b/g, 'let us'],
  [/\b(it|he|she|that|this|there|here|what|where|who|how|when)'s\b/g, '$1 is'],
  [/\b(i|you|he|she|it|we|they)'d\b/g, '$1 would'],
]

/** Đưa câu về một dạng để so: không phân biệt hoa thường, dấu câu và cách viết tắt. */
export function answerKey(text: string): string {
  const base = text.normalize('NFC').toLowerCase().replace(/[‘’ʼ`]/g, "'")
  return SHORT.reduce((s, [from, to]) => s.replace(from, to), base)
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim()
}

/** Câu trả lời có trùng một đáp án không. Câu điền chỗ trống có thể gõ riêng phần điền hoặc cả câu. */
export function matchesAnswer(task: GrammarTask, answer: string): boolean {
  const key = answerKey(answer)
  return task.answers.some(
    (a) => answerKey(a) === key || (task.type === 'fill' && answerKey(fullAnswer({ ...task, answers: [a] })) === key),
  )
}
