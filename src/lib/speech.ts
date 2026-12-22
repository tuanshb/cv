import { useSyncExternalStore } from 'react'
import { createSpeaker, type SpeechStatus } from './speaker'
import { settingStore } from './store'
import { pickVoice, type Gender } from './voices'

export const RATES = [
  { value: 0.75, label: 'Chậm' },
  { value: 1, label: 'Bình thường' },
] as const

export const genderStore = settingStore<Gender>(
  'voiceGender',
  'female',
  (v): v is Gender => v === 'female' || v === 'male',
)
/** voiceURI của giọng người học tự chọn; chuỗi rỗng là tự động chọn theo nam/nữ. */
export const voiceStore = settingStore<string>('voiceUri', '', (v): v is string => typeof v === 'string')
export const rateStore = settingStore<number>(
  'voiceRate',
  1,
  (v): v is number => RATES.some((r) => r.value === v),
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
let state: { status: SpeechStatus } = { status: 'idle' }
const statusListeners = new Set<() => void>()
function setStatus(status: SpeechStatus) {
  state = { status }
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
      onStatus: setStatus,
    })
  : null

// Chuyển ứng dụng giữa lúc đang đọc có thể làm bộ đọc của iPhone kẹt tới khi tải lại trang.
if (speaker)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) speaker.stop()
  })

export function speak(text: string): void {
  if (!speaker) {
    setStatus('unsupported')
    return
  }
  try {
    // Xin phát như nhạc để iPhone bớt phụ thuộc công tắc im lặng; máy không hỗ trợ thì bỏ qua.
    const { audioSession } = navigator as { audioSession?: { type: string } }
    if (audioSession) audioSession.type = 'playback'
  } catch {
    // Chỉ là phần cải thiện thêm.
  }
  const available = speechSynthesis.getVoices()
  const voice =
    available.find((v) => v.voiceURI === voiceStore.get()) ??
    pickVoice(available, genderStore.get())?.voice ??
    null
  speaker.speak({ text, rate: rateStore.get(), voice })
}
