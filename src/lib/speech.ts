import { useSyncExternalStore } from 'react'
import { AiError } from './ai/types'
import { geminiClip, loadPack, readyClip, type LessonRef } from './clips'
import { createPlayer } from './player'
import { createSpeaker, type SpeechStatus } from './speaker'
import { settingStore } from './store'
import { pickVoice, type Gender } from './voices'

export const RATES = [
  { value: 0.75, label: 'Chậm' },
  { value: 1, label: 'Bình thường' },
] as const

export type VoiceSource = 'ready' | 'gemini' | 'device'
/** Nguồn giọng ưu tiên; câu nào nguồn này không có thì lùi về nguồn đơn giản hơn. */
export const sourceStore = settingStore<VoiceSource>(
  'voiceSource',
  'ready',
  (v): v is VoiceSource => v === 'ready' || v === 'gemini' || v === 'device',
)

export const genderStore = settingStore<Gender>(
  'voiceGender',
  'female',
  (v): v is Gender => v === 'female' || v === 'male',
)
/** voiceURI của giọng người học tự chọn; chuỗi rỗng là tự động chọn theo nam/nữ. */
export const voiceStore = settingStore<string>('voiceUri', '', (v): v is string => typeof v === 'string')
export const rateStore = settingStore<number>('voiceRate', 1, (v): v is number =>
  RATES.some((r) => r.value === v),
)

export const canSpeak = 'speechSynthesis' in window

// Danh sách giọng được nạp bất đồng bộ, nên giữ bản mới nhất và báo khi thay đổi.
let voices: SpeechSynthesisVoice[] = canSpeak ? speechSynthesis.getVoices() : []

function subscribeVoices(listener: () => void) {
  if (!canSpeak) return () => undefined
  const update = () => {
    voices = speechSynthesis.getVoices()
    listener()
  }
  // Safari cũ không có addEventListener trên speechSynthesis.
  speechSynthesis.addEventListener?.('voiceschanged', update)
  return () => speechSynthesis.removeEventListener?.('voiceschanged', update)
}

export const useVoices = () => useSyncExternalStore(subscribeVoices, () => voices)

// Bọc trong object để hai lần báo giống nhau liên tiếp vẫn là hai lần báo.
interface SpeechState {
  status: SpeechStatus
  /** Lý do phải dùng giọng khác với lựa chọn trong Cài đặt. */
  note?: string
}
let state: SpeechState = { status: 'idle' }
const statusListeners = new Set<() => void>()
function setStatus(status: SpeechStatus, note?: string) {
  state = { status, note }
  statusListeners.forEach((l) => l())
}
export const useSpeechState = () =>
  useSyncExternalStore(
    (listener) => {
      statusListeners.add(listener)
      return () => statusListeners.delete(listener)
    },
    () => state,
  )

const speaker = canSpeak
  ? createSpeaker({
      synth: speechSynthesis,
      utterance: (text) => new SpeechSynthesisUtterance(text),
      onStatus: (status) => setStatus(status),
    })
  : null

const player = createPlayer((status) => setStatus(status))
let turn = 0

export function stopSpeaking(): void {
  turn++
  player.stop()
  speaker?.stop()
}

// Chuyển ứng dụng giữa lúc đang đọc có thể làm bộ đọc của iPhone kẹt tới khi tải lại trang.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopSpeaking()
})

function speakOnDevice(text: string) {
  if (!speaker) {
    setStatus('unsupported')
    return
  }
  const available = speechSynthesis.getVoices()
  const voice =
    available.find((v) => v.voiceURI === voiceStore.get()) ??
    pickVoice(available, genderStore.get())?.voice ??
    null
  speaker.speak({ text, rate: rateStore.get(), voice })
}

/** Tải trước gói giọng đọc của bài đang mở. */
export function warmUp(lesson: LessonRef): void {
  if (sourceStore.get() === 'ready') void loadPack(lesson, genderStore.get())?.catch(() => undefined)
}

/** Đọc một câu. `lesson` cho biết tìm giọng đọc sẵn ở bài nào. */
export async function speak(text: string, lesson: LessonRef | null = null): Promise<void> {
  const mine = ++turn
  const rate = rateStore.get()
  const gender = genderStore.get()
  const source = sourceStore.get()
  player.stop()
  try {
    // Xin phát như nhạc để iPhone bớt phụ thuộc chế độ im lặng; máy không hỗ trợ thì bỏ qua.
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'playback'
  } catch {
    // Chỉ là phần cải thiện thêm.
  }

  // Các nhánh dưới đây phải gọi phát ngay trong cú chạm khi có thể, nếu không iPhone sẽ chặn.
  if (source === 'ready' && lesson !== null) {
    const clip = readyClip(text, lesson, gender)
    if (clip) {
      if (speechSynthesisBusy()) speaker?.stop()
      if (await player.play(clip, 'audio/mpeg', rate)) return
    }
  }
  const pack = source !== 'device' && lesson !== null ? loadPack(lesson, gender) : null
  if (source === 'device' || (source === 'ready' && !pack)) {
    speakOnDevice(text)
    return
  }

  if (speechSynthesisBusy()) speaker?.stop()
  player.prime()
  setStatus('waiting')
  let note: string | undefined
  if (source === 'gemini') {
    try {
      const clip = await geminiClip(text, gender)
      if (mine !== turn) return
      if (await player.play(clip.audio, clip.mime, rate)) return
    } catch (e) {
      // Đang tạm nghỉ thì đã báo ở lần lỗi trước, không nhắc lại mỗi lần bấm.
      if (e instanceof AiError && e.kind !== 'cooling')
        note = `${e.message} Đang dùng giọng khác thay cho Gemini.`
    }
    if (mine !== turn) return
  }
  const clip = await pack?.then((p) => p.get(text)).catch(() => undefined)
  if (mine !== turn) return
  if (note) setStatus('waiting', note)
  if (clip && (await player.play(clip, 'audio/mpeg', rate))) return
  if (mine === turn) speakOnDevice(text)
}

const speechSynthesisBusy = () => canSpeak && (speechSynthesis.speaking || speechSynthesis.pending)
