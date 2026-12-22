import { useSyncExternalStore } from 'react'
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

// Giữ tham chiếu: Chrome có thể dọn câu đang đọc và ngắt tiếng giữa chừng.
let current: SpeechSynthesisUtterance | null = null

export function speak(text: string): void {
  if (!canSpeak) return
  if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel()
  current = new SpeechSynthesisUtterance(text)
  current.lang = 'en-US'
  current.rate = rateStore.get()
  const picked = pickVoice(speechSynthesis.getVoices(), genderStore.get())
  if (picked) current.voice = picked.voice
  speechSynthesis.speak(current)
}
