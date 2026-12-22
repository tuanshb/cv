import { describe, expect, it } from 'vitest'
import { batchPrompt, parseBatch, parseGrade, parsePronunciation, pronunciationLabel } from '../src/lib/ai/grade'
import { toAiError } from '../src/lib/ai/providers'
import { runWithKeys } from '../src/lib/ai/runner'
import { AiError, type AiErrorKind, type ApiKey } from '../src/lib/ai/types'

const key = (id: string, order: number, more: Partial<ApiKey> = {}): ApiKey => ({
  id,
  label: id,
  provider: 'gemini',
  baseUrl: '',
  secret: { plain: id },
  models: { grade: 'm', pronounce: 'm', voice: '' },
  enabled: true,
  order,
  calls: 0,
  tokens: 0,
  lastError: null,
  cooldowns: {},
  ...more,
})

async function run(keys: ApiKey[], broken: Record<string, AiErrorKind> = {}, now = 1000) {
  const tried: string[] = []
  const failed: string[] = []
  const result = await runWithKeys(
    keys,
    'grade',
    (k) => {
      tried.push(k.id)
      const kind = broken[k.id]
      return kind ? Promise.reject(new AiError(kind, kind)) : Promise.resolve(k.id)
    },
    { now: () => now, onError: (k) => failed.push(k.id) },
  ).catch((e: AiError) => e.kind)
  return { result, tried, failed }
}

describe('chiến lược dùng key', () => {
  it('dùng theo thứ tự ưu tiên, bỏ key tắt hoặc không có model', async () => {
    const keys = [
      key('c', 3),
      key('b', 2),
      key('off', 0, { enabled: false }),
      key('none', 1, { models: { grade: '', pronounce: 'm', voice: '' } }),
    ]
    expect(await run(keys)).toEqual({ result: 'b', tried: ['b'], failed: [] })
  })
  it('tự chuyển key khi sai key, hết quota hoặc bị giới hạn', async () => {
    const keys = [key('a', 1), key('b', 2), key('c', 3), key('d', 4)]
    const r = await run(keys, { a: 'auth', b: 'quota', c: 'rate' })
    expect(r).toEqual({ result: 'd', tried: ['a', 'b', 'c', 'd'], failed: ['a', 'b', 'c'] })
  })
  it('bỏ qua key đang tạm nghỉ rồi dùng lại khi hết giờ', async () => {
    const keys = [key('a', 1, { cooldowns: { m: 5000 } }), key('b', 2)]
    expect((await run(keys, {}, 1000)).result).toBe('b')
    expect((await run(keys, {}, 5000)).result).toBe('a')
  })
  it('tạm nghỉ tính riêng cho từng model', async () => {
    expect((await run([key('a', 1, { cooldowns: { tts: 9e9 } })])).result).toBe('a')
  })
  it('báo đúng khi không còn key nào', async () => {
    expect((await run([])).result).toBe('nokey')
    expect((await run([key('a', 1, { cooldowns: { m: 9e9 } })])).result).toBe('cooling')
    expect((await run([key('a', 1)], { a: 'server' })).result).toBe('server')
  })
  it('key khoá mật khẩu thì dừng ngay, không đổ lỗi cho key', async () => {
    const r = await run([key('a', 1), key('b', 2)], { a: 'locked' })
    expect(r).toEqual({ result: 'locked', tried: ['a'], failed: [] })
  })
})

describe('đọc lỗi của nhà cung cấp', () => {
  it('nhận ra key Gemini sai dù trả về 400 và bọc trong mảng', () => {
    const body = [{ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }]
    expect(toAiError(400, body, null).kind).toBe('auth')
  })
  it('phân biệt hết lượt trong ngày với gọi quá nhanh', () => {
    const perDay = {
      error: {
        details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }],
      },
    }
    expect(toAiError(429, perDay, null).kind).toBe('quota')
    const fast = toAiError(429, { error: { details: [{ retryDelay: '23s' }] } }, null)
    expect([fast.kind, fast.retryAfter]).toEqual(['rate', 23000])
    expect(toAiError(429, null, '7').retryAfter).toBe(7000)
  })
  it('các lỗi còn lại', () => {
    expect(toAiError(401, null, null).kind).toBe('auth')
    expect(toAiError(429, { error: { code: 'insufficient_quota' } }, null).kind).toBe('quota')
    expect(toAiError(503, 'x', null).kind).toBe('server')
    expect(toAiError(404, { error: { message: 'no model' } }, null).message).toContain('no model')
  })
})

describe('hợp đồng JSON chấm bài', () => {
  it('đọc được cả khi bọc trong khối mã, và giới hạn điểm 0-100', () => {
    const g = parseGrade(
      '```json\n{"verdict":"partial","score":140,"corrected":" A ","explanation":"b","tips":["c",1]}\n```',
    )
    expect(g).toEqual({ verdict: 'partial', score: 100, corrected: 'A', explanation: 'b', tips: ['c'] })
  })
  it('thiếu kết luận hoặc điểm thì báo lỗi thay vì đoán', () => {
    for (const bad of [
      'xin chào',
      '{}',
      '{"verdict":"ok","score":1}',
      '{"verdict":"correct"}',
      '{"verdict":"correct","score":null}',
    ])
      expect(() => parseGrade(bad)).toThrow(AiError)
  })
  const result = (number: unknown, score: unknown) => ({ number, verdict: 'correct', score })
  const batch = (...results: unknown[]) => JSON.stringify({ results })
  it('chấm gộp: xếp kết quả theo số bài, không theo thứ tự trả lời', () => {
    const grades = parseBatch(batch(result(3, 30), result(1, 10), result('2', 20)), 3)
    expect(grades.map((g) => g?.score)).toEqual([10, 20, 30])
  })
  it('chấm gộp: bài bị sót, hỏng hoặc sai số không làm mất bài khác', () => {
    const grades = parseBatch(batch(null, result(2, 20), result(2, 99), result(1, null), result(9, 90)), 3)
    expect(grades.map((g) => g?.score)).toEqual([undefined, 20, undefined])
    expect(grades).toHaveLength(3)
  })
  it('chấm gộp: không đọc được bài nào thì báo lỗi để thử key khác', () => {
    for (const bad of ['{}', batch(), batch(result(5, 50))]) expect(() => parseBatch(bad, 2)).toThrow(AiError)
  })
  it('chấm gộp: cụm chỉ nêu một lần, mỗi bài có số riêng', () => {
    const task = { phrase: 'run over', meanings: ['cán qua'], sample: null }
    const prompt = batchPrompt([
      { ...task, prompt: 'P1', answer: 'A1' },
      { ...task, prompt: null, answer: 'A2' },
    ])
    expect(prompt.match(/Target phrase/g)).toHaveLength(1)
    expect(prompt).toMatch(/Exercise 1\n.*P1\n.*"A1"\n\nExercise 2\n.*\n.*"A2"$/)
  })
  it('chấm phát âm', () => {
    const p = parsePronunciation(
      '{"score":79.6,"transcript":"run over","issues":[{"word":"run","problem":"x"},{}],"explanation":"y"}',
    )
    expect(p.score).toBe(80)
    expect(p.issues).toEqual([{ word: 'run', problem: 'x', tip: '' }])
    expect([80, 79, 59].map(pronunciationLabel)).toEqual(['Đạt', 'Khá', 'Cần luyện'])
  })
})
