import type { GrammarTask } from '../types'
import { object, parseItems, str, TEACHER, text } from './grade'
import { AiError } from './types'

export interface GrammarVerdict {
  verdict: 'correct' | 'incorrect'
  corrected: string
  explanation: string
}

export const GRAMMAR_SCHEMA = object({
  results: {
    type: 'array',
    items: object({
      number: { type: 'integer', description: 'Exercise number' },
      verdict: { type: 'string', enum: ['correct', 'incorrect'] },
      corrected: text,
      explanation: text,
    }),
  },
})

export const GRAMMAR_SYSTEM = `${TEACHER}
Grade exercises that practise one grammar point. Judge each exercise on its own, as if it were the only one.
Return exactly one result per exercise, with "number" set to that exercise's number.
- "verdict": "correct" when the sentence follows the task, keeps the meaning, uses the grammar point where the task needs it, and has no grammar error. Accept any natural wording, not only the sample answers. Ignore capitalization and final punctuation. Otherwise "incorrect".
- "corrected": the learner's sentence with the smallest changes that make it right. Repeat it unchanged when it is already right.
- "explanation": what is right or wrong and why, naming the grammar rule, 1 to 3 sentences.`

const TASK = {
  fill: 'Fill in the blank',
  rewrite: 'Rewrite the sentence as the start in parentheses and the hint ask',
  translate: 'Translate the Vietnamese sentence into English',
}

export function grammarPrompt(topic: string, items: { task: GrammarTask; answer: string }[]): string {
  return [
    `Grammar point: ${topic}`,
    ...items.flatMap(({ task, answer }, i) => [
      '',
      `Exercise ${i + 1}. ${TASK[task.type]}: ${task.prompt}`,
      `Hint shown to the learner: ${task.hint}`,
      `Sample answers: ${task.answers.join(' / ')}`,
      `Learner's answer: ${JSON.stringify(answer)}`,
    ]),
  ].join('\n')
}

function read(o: Record<string, unknown>): GrammarVerdict {
  if (o.verdict !== 'correct' && o.verdict !== 'incorrect')
    throw new AiError('reply', 'AI trả lời thiếu kết luận.')
  return { verdict: o.verdict, corrected: str(o.corrected), explanation: str(o.explanation) }
}

export const parseGrammar = (reply: string, count: number) => parseItems(reply, count, read)
