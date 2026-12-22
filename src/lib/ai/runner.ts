import { AiError, type ApiKey, type Feature } from './types'

const MINUTE = 60_000

/** Key vừa lỗi thì cho model đó nghỉ bao lâu trước khi thử lại; 0 là không cần nghỉ. */
export function cooldownFor(error: AiError): number {
  if (error.kind === 'rate') return error.retryAfter ?? MINUTE
  if (error.kind === 'quota' || error.kind === 'auth') return 60 * MINUTE
  return 0
}

export function usableKeys(keys: ApiKey[], feature: Feature): ApiKey[] {
  return keys.filter((k) => k.enabled && k.models[feature]).toSorted((a, b) => a.order - b.order)
}

interface Hooks {
  now: () => number
  onError: (key: ApiKey, model: string, error: AiError) => void
}

/** Thử lần lượt các key theo thứ tự ưu tiên, bỏ qua key đang tạm nghỉ, tới khi có key trả lời được. */
export async function runWithKeys<T>(
  keys: ApiKey[],
  feature: Feature,
  attempt: (key: ApiKey, model: string) => Promise<T>,
  { now, onError }: Hooks,
): Promise<T> {
  const usable = usableKeys(keys, feature)
  if (usable.length === 0) throw new AiError('nokey', 'Chưa có key AI nào cho tính năng này.')
  const wakeAt = (k: ApiKey) => k.cooldowns[k.models[feature]] ?? 0
  const ready = usable.filter((k) => wakeAt(k) <= now())
  if (ready.length === 0) {
    const minutes = Math.ceil((Math.min(...usable.map(wakeAt)) - now()) / MINUTE)
    const reason = usable.find((k) => k.lastError)?.lastError?.text ?? ''
    throw new AiError(
      'cooling',
      `Mọi key đang tạm nghỉ, thử lại sau khoảng ${minutes} phút. ${reason}`.trim(),
    )
  }

  let last: AiError | null = null
  for (const key of ready) {
    try {
      return await attempt(key, key.models[feature])
    } catch (e) {
      const error = e instanceof AiError ? e : new AiError('reply', 'AI trả về nội dung không đọc được.')
      // Khoá mật khẩu là chuyện của người dùng, đổi key khác cũng không giúp được.
      if (error.kind === 'locked') throw error
      onError(key, key.models[feature], error)
      last = error
    }
  }
  throw last ?? new AiError('nokey', 'Chưa có key AI nào cho tính năng này.')
}
