export type ProviderId = 'gemini' | 'openai' | 'anthropic' | 'openrouter' | 'custom'
export type Feature = 'grade' | 'pronounce' | 'voice'

export type Secret = { plain: string } | { iv: string; data: string }

export interface ApiKey {
  id: string
  label: string
  provider: ProviderId
  /** Chỉ dùng cho nhà cung cấp tuỳ chỉnh. */
  baseUrl: string
  secret: Secret
  /** Model của từng tính năng; để trống là không dùng key này cho tính năng đó. */
  models: Record<Feature, string>
  enabled: boolean
  /** Số nhỏ được dùng trước. */
  order: number
  calls: number
  tokens: number
  lastError: { text: string; at: number } | null
  /** Model -> thời điểm hết tạm nghỉ. Hạn mức thường tính riêng cho từng model. */
  cooldowns: Record<string, number>
}

export type AiErrorKind =
  /** Chưa có key nào dùng được cho tính năng này. */
  | 'nokey'
  /** Key đang khoá bằng mật khẩu. */
  | 'locked'
  /** Mọi key đang tạm nghỉ. */
  | 'cooling'
  | 'auth'
  | 'quota'
  | 'rate'
  | 'model'
  | 'server'
  | 'network'
  /** AI trả lời không đúng định dạng. */
  | 'reply'

export class AiError extends Error {
  readonly kind: AiErrorKind
  /** Nhà cung cấp yêu cầu chờ bao lâu, tính bằng mili giây. */
  readonly retryAfter: number | undefined

  constructor(kind: AiErrorKind, message: string, retryAfter?: number) {
    super(message)
    this.name = 'AiError'
    this.kind = kind
    this.retryAfter = retryAfter
  }
}

export interface AiRequest {
  system: string
  prompt: string
  /** JSON Schema của câu trả lời. */
  schema: Record<string, unknown>
  /** WAV mã hoá base64. */
  wav?: string
}

export interface AiReply {
  text: string
  tokens: number
}

/** Những gì cần để gọi một key, sau khi đã giải mã. */
export interface Endpoint {
  provider: ProviderId
  baseUrl: string
  secret: string
  model: string
}
