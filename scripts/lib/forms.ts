import { fold } from '../../src/lib/text'

const PLACEHOLDER = /^(~+|someone|somebody|something|someone's|somebody's|one's)$/
const OPTIONAL_WORDS = new Set([
  'on', 'with', 'up', 'for', 'at', 'from', 'of', 'to', 'the', 'it', 'in', 'into', 'sick', 'be',
])
const SLOT = '\u25A1'

export interface Token {
  text: string
  start: number
  end: number
}

/** Tách từ, giữ `24/7`, `clock-in`, `don't` là một từ. */
export function tokenize(text: string): Token[] {
  const re = /\d+\/\d+|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu
  return [...text.matchAll(re)].map((m) => ({
    text: fold(m[0]),
    start: m.index,
    end: m.index + m[0].length,
  }))
}

/** Tách tên cụm thành các lựa chọn: "a / b", "a vs b", "stamp/stomp on"; bỏ qua "/" trong ngoặc. */
function splitAlternatives(phrase: string): string[] {
  const parts = phrase.split(/(?:\s+\/\s+|\s+vs\.?\s+)(?![^(]*\))/).map((p) => p.trim())
  const head = (parts[0] ?? '').split(' ')
  const spaced = parts.flatMap((part, i) => {
    // "to talk trash / smack": lựa chọn một từ thay cho từ cuối của cụm đầu.
    if (i > 0 && !/[\s-]/.test(part) && head.length > 1) return [[...head.slice(0, -1), part].join(' ')]
    return [part]
  })
  return spaced.flatMap((part) => {
    const words = part.split(' ')
    const at = words.findIndex((w) => /^\p{L}+\/\p{L}+$/u.test(w))
    if (at < 0) return [part]
    return (words[at] ?? '').split('/').map((w) => words.with(at, w).join(' '))
  })
}

/** "(on)" cho hai dạng có và không có; phần chú thích trong ngoặc thì bỏ. */
function expandParens(phrase: string): string[] {
  const m = /\(([^)]*)\)/.exec(phrase)
  if (!m) return [phrase]
  const inner = m[1] ?? ''
  const before = phrase.slice(0, m.index)
  const after = phrase.slice(m.index + m[0].length)
  const words = inner.split(' ')
  let options: string[]
  if (words.some((w) => w.split('/').some((x) => PLACEHOLDER.test(x)))) options = [SLOT]
  else if (words.every((w) => w === '/' || OPTIONAL_WORDS.has(w)))
    options = ['', ...inner.split(/\s*\/\s*/)]
  else options = ['']
  return options.flatMap((o) => expandParens(`${before} ${o} ${after}`))
}

/**
 * Các dạng chữ được phép khớp của một tên cụm. Chỗ trống ở hai đầu được cắt bỏ;
 * chỗ trống ở giữa nghĩa là cụm tách rời, không đoán nên không sinh dạng nào.
 */
export function matchForms(phrase: string): string[] {
  const forms = new Set<string>()
  const alternatives = splitAlternatives(fold(phrase)).flatMap((alt) =>
    expandParens(alt).map((expanded) => ({
      expanded,
      // Một vế đơn lẻ như "it" trong "that / it" cũng quá chung chung; "clock-in" thì không.
      cut: expanded !== alt || (alt !== fold(phrase) && !alt.includes('-')),
    })),
  )
  for (const { expanded, cut } of alternatives) {
    let words = expanded
      .replace(/\[blank\]|\.\.\.|~+/g, ` ${SLOT} `)
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => (w.split('/').some((x) => PLACEHOLDER.test(x)) ? SLOT : w))
    const trimmed = cut || words.includes(SLOT)
    while (words[0] === SLOT) words = words.slice(1)
    while (words.at(-1) === SLOT) words = words.slice(0, -1)
    if (words.length === 0 || words.includes(SLOT)) continue

    const tokens = tokenize(words.join(' ')).map((t) => t.text)
    // Cắt gọn mà chỉ còn một từ thì quá chung chung, trừ khi tên cụm vốn là một từ.
    const add = (ts: string[], shortened: boolean) => {
      if (ts.length > 1 || (ts.length === 1 && !shortened)) forms.add(ts.join(' '))
    }
    add(tokens, trimmed)
    if (tokens[0] === 'to') {
      add(tokens.slice(1), true)
      if (tokens[1] === 'be') add(tokens.slice(2), true)
    }
  }
  return [...forms]
}

/** Biến thể ghi trong bài học: "ran over (quá khứ)" -> "ran over". */
export function variantForm(variant: string): string {
  return tokenize(variant.replace(/\([^)]*\)/g, ' '))
    .map((t) => t.text)
    .join(' ')
}
