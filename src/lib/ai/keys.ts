import { useSyncExternalStore } from 'react'
import { askToPersist, db } from '../db'
import { ask, geminiSpeech, hearsAudio, listModels } from './providers'
import { cooldownFor, runWithKeys, usableKeys } from './runner'
import { AiError, type AiRequest, type ApiKey, type Endpoint, type Feature } from './types'
import { changePassword, hasPassword, isLocked, reveal, seal, unlock } from './vault'

interface State {
  keys: ApiKey[]
  ready: boolean
  locked: boolean
  hasPassword: boolean
}

let state: State = { keys: [], ready: false, locked: isLocked(), hasPassword: hasPassword() }
const listeners = new Set<() => void>()

function update(keys: ApiKey[]) {
  state = {
    keys: keys.toSorted((a, b) => a.order - b.order),
    ready: true,
    locked: isLocked(),
    hasPassword: hasPassword(),
  }
  listeners.forEach((l) => l())
}

const loaded = db.apiKeys
  .toArray()
  .then(update)
  .catch(() => update([]))

export const useApiKeys = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

async function put(key: ApiKey): Promise<void> {
  update([...state.keys.filter((k) => k.id !== key.id), key])
  // Trình duyệt chặn lưu trữ thì key vẫn dùng được tới khi đóng trang.
  await db.apiKeys.put(key).catch(() => undefined)
}

function patch(id: string, change: (key: ApiKey) => Partial<ApiKey>): Promise<void> {
  const key = state.keys.find((k) => k.id === id)
  return key ? put({ ...key, ...change(key) }) : Promise.resolve()
}

export type KeyDraft = Pick<ApiKey, 'label' | 'provider' | 'baseUrl' | 'models'>

/** Thêm key mới (id null) hoặc sửa; `secret` để trống là giữ key cũ. */
export async function saveKey(id: string | null, draft: KeyDraft, secret: string): Promise<void> {
  askToPersist()
  const old = state.keys.find((k) => k.id === id)
  const sealed = secret ? await seal(secret) : old?.secret
  if (!sealed) throw new AiError('auth', 'Hãy dán key vào.')
  await put({
    id: old?.id ?? crypto.randomUUID(),
    enabled: old?.enabled ?? true,
    order: old?.order ?? Math.max(0, ...state.keys.map((k) => k.order)) + 1,
    calls: old?.calls ?? 0,
    tokens: old?.tokens ?? 0,
    ...draft,
    secret: sealed,
    lastError: null,
    cooldowns: {},
  })
}

export async function removeKey(id: string): Promise<void> {
  update(state.keys.filter((k) => k.id !== id))
  await db.apiKeys.delete(id).catch(() => undefined)
}

export const setEnabled = (id: string, enabled: boolean) => patch(id, () => ({ enabled }))

export async function moveKey(id: string, step: 1 | -1): Promise<void> {
  const at = state.keys.findIndex((k) => k.id === id)
  const [a, b] = [state.keys[at], state.keys[at + step]]
  if (!a || !b) return
  await put({ ...a, order: b.order })
  await put({ ...b, order: a.order })
}

export async function openVault(password: string): Promise<boolean> {
  const ok = await unlock(password)
  if (ok) update(state.keys)
  return ok
}

/** Đặt, đổi hoặc bỏ mật khẩu rồi ghi lại toàn bộ key theo cách mới. */
export async function setPassword(password: string | null): Promise<void> {
  const plain = await Promise.all(state.keys.map((k) => reveal(k.secret)))
  await changePassword(password)
  const keys = await Promise.all(
    state.keys.map(async (k, i) => ({ ...k, secret: await seal(plain[i] ?? '') })),
  )
  update(keys)
  await db.apiKeys.bulkPut(keys)
}

/** Quên mật khẩu thì chỉ còn cách xoá hết key rồi nhập lại. */
export async function resetVault(): Promise<void> {
  await db.apiKeys.clear()
  await changePassword(null)
  update([])
}

const endpointOf = async (key: ApiKey, model: string): Promise<Endpoint> => ({
  provider: key.provider,
  baseUrl: key.provider === 'custom' ? key.baseUrl : '',
  secret: await reveal(key.secret),
  model,
})

const errorNote = (error: AiError) => ({ text: error.message, at: Date.now() })

export async function testKey(key: ApiKey): Promise<string[]> {
  try {
    const models = await listModels(await endpointOf(key, ''))
    await patch(key.id, () => ({ lastError: null, cooldowns: {} }))
    return models
  } catch (e) {
    if (e instanceof AiError && e.kind !== 'locked') await patch(key.id, () => ({ lastError: errorNote(e) }))
    throw e
  }
}

async function run<T extends { tokens: number }>(
  feature: Feature,
  keys: ApiKey[],
  call: (endpoint: Endpoint, key: ApiKey) => Promise<T>,
): Promise<T> {
  return runWithKeys(
    keys,
    feature,
    async (key, model) => {
      const reply = await call(await endpointOf(key, model), key)
      await patch(key.id, (k) => ({ calls: k.calls + 1, tokens: k.tokens + reply.tokens, lastError: null }))
      return reply
    },
    {
      now: Date.now,
      onError: (key, model, error) => {
        const rest = cooldownFor(error)
        void patch(key.id, (k) => ({
          calls: k.calls + 1,
          lastError: errorNote(error),
          cooldowns: rest > 0 ? { ...k.cooldowns, [model]: Date.now() + rest } : k.cooldowns,
        }))
      },
    },
  )
}

/** Hỏi AI và đọc câu trả lời; đọc không được thì tính là lỗi của key đó để thử key kế tiếp. */
export async function askAi<T>(
  feature: 'grade' | 'pronounce',
  build: (key: ApiKey) => AiRequest | null,
  parse: (text: string) => T,
): Promise<T> {
  await loaded
  // Khi có bản ghi âm, chỉ key nghe được mới dùng được; build trả về null để loại key.
  const keys = state.keys.filter((k) => build(k) !== null)
  const reply = await run(feature, keys, async (endpoint, key) => {
    const request = build(key)
    if (!request) throw new AiError('model', 'Key này không dùng được cho tính năng này.')
    const { text, tokens } = await ask(endpoint, request)
    return { value: parse(text), tokens }
  })
  return reply.value
}

/** Có key nào nhận được file ghi âm không. */
export const canSendAudio = () => usableKeys(state.keys, 'pronounce').some((k) => hearsAudio(k.provider))

const BACKUP_VOICE_MODEL = 'gemini-3.8-flash-lite-tts'

/** Tạo giọng Gemini; model chính hết lượt thì thử model nhẹ hơn vì hạn mức tính riêng. */
export async function askVoice(text: string, voice: string) {
  await loaded
  const keys = state.keys.filter((k) => k.provider === 'gemini')
  const backups = keys.map((k) => ({
    ...k,
    order: k.order + 1e6,
    models: { ...k.models, voice: k.models.voice && BACKUP_VOICE_MODEL },
  }))
  return run('voice', [...keys, ...backups], (endpoint) => geminiSpeech(endpoint, text, voice))
}
