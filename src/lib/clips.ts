import { askVoice } from './ai/keys'
import { fromBase64 } from './ai/vault'
import { packName, readPack } from './audio-pack'
import { askToPersist, db } from './db'
import { toWav } from './wav'
import type { Gender } from './voices'

type Pack = Map<string, Uint8Array<ArrayBuffer>>

/** Bài mà một câu thuộc về; mỗi bộ có gói giọng đọc riêng. */
export interface LessonRef {
  collection: string
  id: number
}

const libraries = new Map<string, Record<string, string>>()
const packs = new Map<string, Promise<Pack>>()
const opened = new Map<string, Pack>()

/** Báo một bộ có những gói giọng đọc sẵn nào. */
export function setLibrary(collection: string, audio: Record<string, string>): void {
  libraries.set(collection, audio)
}

function packUrl({ collection, id }: LessonRef, gender: Gender): string | null {
  const name = packName(id, gender)
  const version = libraries.get(collection)?.[name]
  return version ? `${import.meta.env.BASE_URL}audio/${collection}/${name}?v=${version}` : null
}

/** Câu đã tải sẵn trong bộ nhớ thì trả về ngay, để phát được trong chính cú chạm. */
export function readyClip(text: string, lesson: LessonRef, gender: Gender) {
  const url = packUrl(lesson, gender)
  return url === null ? undefined : opened.get(url)?.get(text)
}

/** Tải gói giọng đọc của một bài; null khi bài chưa có gói. */
export function loadPack(lesson: LessonRef, gender: Gender): Promise<Pack> | null {
  const url = packUrl(lesson, gender)
  if (url === null) return null
  let pack = packs.get(url)
  if (!pack) {
    pack = fetch(url).then(async (res) => {
      if (!res.ok) throw new Error(`Không tải được giọng đọc (${res.status})`)
      const clips = readPack(await res.arrayBuffer())
      opened.set(url, clips)
      return clips
    })
    packs.set(url, pack)
    pack.catch(() => packs.delete(url))
  }
  return pack
}

const GEMINI_VOICES: Record<Gender, string> = { female: 'Aoede', male: 'Charon' }

const making = new Map<string, Promise<{ audio: ArrayBuffer; mime: string }>>()

/** Giọng Gemini của một câu: lấy bản đã lưu, chưa có thì tạo một lần rồi lưu. */
export async function geminiClip(text: string, gender: Gender) {
  const voice = GEMINI_VOICES[gender]
  const key = `gemini:${voice}:${text}`
  const saved = await db.clips.get(key).catch(() => undefined)
  if (saved) return saved
  let made = making.get(key)
  if (!made) {
    made = askVoice(text, voice).then(async (reply) => {
      const bytes = fromBase64(reply.data)
      const raw = /l16|pcm/i.test(reply.mime)
      const rate = Number(/rate=(\d+)/.exec(reply.mime)?.[1] ?? 24000)
      const clip = raw
        ? { audio: toWav(bytes, rate), mime: 'audio/wav' }
        : { audio: bytes.buffer, mime: reply.mime }
      askToPersist()
      await db.clips.put({ key, ...clip, at: Date.now() }).catch(() => undefined)
      return clip
    })
    making.set(key, made)
    void made.catch(() => undefined).finally(() => making.delete(key))
  }
  return made
}
