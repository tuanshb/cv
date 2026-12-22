import { readSetting, writeSetting } from '../settings'
import { AiError, type Secret } from './types'

interface Sealed {
  iv: string
  data: string
}
interface Lock {
  salt: string
  /** Chuỗi biết trước đã mã hoá, để biết mật khẩu nhập vào có đúng không. */
  check: Sealed
}

const ITERATIONS = 600_000
const CHECK = 'everyday-american'

const isLock = (v: unknown): v is Lock | null =>
  v === null || (typeof v === 'object' && 'salt' in v && 'check' in v)

let lock = readSetting<Lock | null>('vault', null, isLock)
/** Chỉ nằm trong bộ nhớ, nên mỗi lần mở lại ứng dụng phải nhập mật khẩu. */
let open: CryptoKey | null = null

export const hasPassword = () => lock !== null
export const isLocked = () => lock !== null && open === null

export function toBase64(bytes: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    raw,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encrypt(key: CryptoKey, text: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) }
}

async function decrypt(key: CryptoKey, sealed: Sealed): Promise<string> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv) },
    key,
    fromBase64(sealed.data),
  )
  return new TextDecoder().decode(plain)
}

export async function seal(text: string): Promise<Secret> {
  if (!lock) return { plain: text }
  if (!open) throw new AiError('locked', 'Hãy mở khoá key bằng mật khẩu trước.')
  return encrypt(open, text)
}

export async function reveal(secret: Secret): Promise<string> {
  if ('plain' in secret) return secret.plain
  if (!open) throw new AiError('locked', 'Key đang khoá. Hãy mở Quản lý API và nhập mật khẩu.')
  return decrypt(open, secret)
}

export async function unlock(password: string): Promise<boolean> {
  if (!lock) return true
  const key = await derive(password, fromBase64(lock.salt))
  try {
    await decrypt(key, lock.check)
  } catch {
    return false
  }
  open = key
  return true
}

/** Đặt hoặc bỏ (null) mật khẩu. Nơi gọi phải giải mã mọi key trước và mã hoá lại sau khi gọi. */
export async function changePassword(password: string | null): Promise<void> {
  if (password === null) {
    lock = null
    open = null
  } else {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    open = await derive(password, salt)
    lock = { salt: toBase64(salt), check: await encrypt(open, CHECK) }
  }
  writeSetting('vault', lock)
}
