import { AiError, type AiReply, type AiRequest, type Endpoint, type Feature, type ProviderId } from './types'

export interface Provider {
  id: ProviderId
  label: string
  baseUrl: string
  /** Trang lấy key. */
  keyUrl: string | null
  models: Record<Feature, string>
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyUrl: 'https://aistudio.google.com/apikey',
    models: { grade: 'gemini-3.8-flash', pronounce: 'gemini-3.8-flash', voice: 'gemini-3.8-flash-tts' },
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    keyUrl: 'https://platform.openai.com/api-keys',
    models: { grade: 'gpt-6-luna', pronounce: 'gpt-audio-1.5', voice: '' },
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    baseUrl: 'https://api.anthropic.com/v1',
    keyUrl: 'https://platform.claude.com/settings/keys',
    models: { grade: 'claude-opus-5-6', pronounce: 'claude-opus-5-6', voice: '' },
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyUrl: 'https://openrouter.ai/keys',
    models: { grade: 'google/gemini-3.8-flash', pronounce: 'google/gemini-3.8-flash', voice: '' },
  },
  custom: {
    id: 'custom',
    label: 'Tuỳ chỉnh (tương thích OpenAI)',
    baseUrl: '',
    keyUrl: null,
    models: { grade: '', pronounce: '', voice: '' },
  },
}

/** Nhà cung cấp nhận được file ghi âm; các bên còn lại chấm phát âm qua chữ đã nhận dạng. */
export const hearsAudio = (provider: ProviderId) => provider === 'gemini' || provider === 'openai'

const TIMEOUT = 60_000

interface ErrorBody {
  error?: {
    message?: string
    code?: number | string
    details?: { reason?: string; retryDelay?: string; violations?: { quotaId?: string }[] }[]
  }
}

/** Đổi lỗi HTTP của các nhà cung cấp về một bộ lỗi chung, kèm lời giải thích tiếng Việt. */
export function toAiError(status: number, body: unknown, retryAfterHeader: string | null): AiError {
  // API Interactions của Gemini bọc lỗi trong một mảng.
  const { error } = ((Array.isArray(body) ? body[0] : body) ?? {}) as ErrorBody
  const details = Array.isArray(error?.details) ? error.details : []
  const message = typeof error?.message === 'string' ? error.message : ''
  const code = String(error?.code ?? '')

  if (status === 401 || status === 403 || details.some((d) => d.reason === 'API_KEY_INVALID'))
    return new AiError('auth', 'Key không đúng hoặc không có quyền dùng model này.')
  if (status === 402 || code === 'insufficient_quota')
    return new AiError('quota', 'Tài khoản của key này đã hết tiền hoặc hết lượt.')
  if (status === 429) {
    if (details.some((d) => d.violations?.some((v) => /PerDay/i.test(v.quotaId ?? ''))))
      return new AiError('quota', 'Model này đã hết lượt miễn phí trong ngày.')
    const delay = details.find((d) => d.retryDelay)?.retryDelay ?? retryAfterHeader ?? ''
    const seconds = parseFloat(delay)
    return new AiError(
      'rate',
      'Gọi quá nhanh nên bị giới hạn tạm thời.',
      Number.isFinite(seconds) ? seconds * 1000 : undefined,
    )
  }
  if (status >= 500) return new AiError('server', `Máy chủ AI đang lỗi (${status}).`)
  return new AiError('model', `AI từ chối yêu cầu (${status}). ${message.slice(0, 200)}`.trim())
}

async function request(url: string, headers: Record<string, string>, body?: unknown): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT),
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'TimeoutError')
      throw new AiError('server', 'AI trả lời quá lâu.')
    throw new AiError('network', 'Không kết nối được. Hãy kiểm tra mạng.')
  }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) throw toAiError(res.status, data, res.headers.get('retry-after'))
  if (data === null) throw new AiError('reply', 'AI trả về nội dung không đọc được.')
  return data
}

const base = (e: Endpoint) => (e.baseUrl || PROVIDERS[e.provider].baseUrl).replace(/\/+$/, '')

function headersOf(e: Endpoint): Record<string, string> {
  if (e.provider === 'gemini') return { 'x-goog-api-key': e.secret }
  if (e.provider === 'anthropic')
    return {
      'x-api-key': e.secret,
      'anthropic-version': '2023-06-01',
      // Cho phép gọi thẳng từ trình duyệt; key là của chính người dùng và chỉ nằm trên máy họ.
      'anthropic-dangerous-direct-browser-access': 'true',
    }
  return { authorization: `Bearer ${e.secret}` }
}

async function askGemini(e: Endpoint, r: AiRequest): Promise<AiReply> {
  const data = (await request(
    `${base(e)}/models/${encodeURIComponent(e.model)}:generateContent`,
    headersOf(e),
    {
      system_instruction: { parts: [{ text: r.system }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: r.prompt },
            ...(r.wav ? [{ inlineData: { mimeType: 'audio/wav', data: r.wav } }] : []),
          ],
        },
      ],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: r.schema },
    },
  )) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
    usageMetadata?: { totalTokenCount?: number }
  }
  const parts = data.candidates?.[0]?.content?.parts ?? []
  return {
    text: parts.map((p) => (p.thought ? '' : (p.text ?? ''))).join(''),
    tokens: data.usageMetadata?.totalTokenCount ?? 0,
  }
}

async function askAnthropic(e: Endpoint, r: AiRequest): Promise<AiReply> {
  const data = (await request(`${base(e)}/messages`, headersOf(e), {
    model: e.model,
    max_tokens: 16000,
    system: r.system,
    messages: [{ role: 'user', content: r.prompt }],
    output_config: { format: { type: 'json_schema', schema: r.schema } },
  })) as {
    content?: { type: string; text?: string }[]
    stop_reason?: string
    usage?: { input_tokens?: number; output_tokens?: number }
  }
  if (data.stop_reason !== 'end_turn')
    throw new AiError('reply', 'Claude không chấm được câu này. Hãy thử lại hoặc sửa câu.')
  return {
    text: (data.content ?? []).map((c) => (c.type === 'text' ? (c.text ?? '') : '')).join(''),
    tokens: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0),
  }
}

async function askOpenAi(e: Endpoint, r: AiRequest): Promise<AiReply> {
  // Model nghe âm thanh và máy chủ tuỳ chỉnh có thể không nhận json_schema, nên mô tả schema bằng lời.
  const strict = !r.wav && e.provider !== 'custom'
  const system = strict
    ? r.system
    : `${r.system}\nReply with only one JSON object that matches this JSON Schema:\n${JSON.stringify(r.schema)}`
  const data = (await request(`${base(e)}/chat/completions`, headersOf(e), {
    model: e.model,
    messages: [
      { role: 'system', content: system },
      {
        role: 'user',
        content: r.wav
          ? [
              { type: 'text', text: r.prompt },
              { type: 'input_audio', input_audio: { data: r.wav, format: 'wav' } },
            ]
          : r.prompt,
      },
    ],
    ...(r.wav && { modalities: ['text'] }),
    ...(strict && {
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'result', strict: true, schema: r.schema },
      },
    }),
  })) as { choices?: { message?: { content?: string | null } }[]; usage?: { total_tokens?: number } }
  return { text: data.choices?.[0]?.message?.content ?? '', tokens: data.usage?.total_tokens ?? 0 }
}

export function ask(e: Endpoint, r: AiRequest): Promise<AiReply> {
  if (e.provider === 'gemini') return askGemini(e, r)
  if (e.provider === 'anthropic') return askAnthropic(e, r)
  return askOpenAi(e, r)
}

/** Kiểm tra key bằng cách hỏi danh sách model, không tốn lượt tạo nội dung. */
export async function listModels(e: Endpoint): Promise<string[]> {
  // OpenRouter cho xem danh sách model kể cả khi key sai, nên hỏi riêng về key trước.
  if (e.provider === 'openrouter') await request(`${base(e)}/key`, headersOf(e))
  const query = { gemini: '?pageSize=1000', anthropic: '?limit=1000' }[e.provider as string] ?? ''
  const data = (await request(`${base(e)}/models${query}`, headersOf(e))) as {
    models?: { name: string }[]
    data?: { id: string }[]
  }
  return [
    ...(data.models ?? []).map((m) => m.name.replace(/^models\//, '')),
    ...(data.data ?? []).map((m) => m.id),
  ].sort()
}

/** Giọng Gemini theo tài liệu Interactions API; mặc định trả về WAV 24 kHz. */
export async function geminiSpeech(
  e: Endpoint,
  text: string,
  voice: string,
): Promise<{ data: string; mime: string; tokens: number }> {
  const reply = (await request(`${base(e)}/interactions`, headersOf(e), {
    model: e.model,
    store: false,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text,
            annotations: [{ type: 'speech_metadata', style: 'clear, natural American English, unhurried' }],
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice }] },
  })) as {
    steps?: { content?: { type: string; data?: string; mime_type?: string }[] }[]
    usage?: { total_tokens?: number }
  }
  const audio = (reply.steps ?? []).flatMap((s) => s.content ?? []).find((c) => c.type === 'audio' && c.data)
  if (!audio?.data) throw new AiError('reply', 'Gemini không trả về âm thanh.')
  return { data: audio.data, mime: audio.mime_type ?? 'audio/wav', tokens: reply.usage?.total_tokens ?? 0 }
}
