import { createRecognition } from './recorder'

export const canDictate = () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window

const ERRORS: Record<string, string> = {
  'not-allowed': 'Chưa được phép dùng micro. Hãy cho phép micro cho trang này trong cài đặt trình duyệt.',
  'service-not-allowed': 'Máy đang tắt nhận dạng giọng nói. Bạn có thể dùng nút micro trên bàn phím.',
  'no-speech': 'Không nghe thấy tiếng nói. Hãy thử lại.',
  network: 'Nhận dạng giọng nói cần có mạng.',
  'audio-capture': 'Không tìm thấy micro trên máy này.',
}

interface Handlers {
  onText: (text: string) => void
  onEnd: (error: string | null) => void
}

/** Nghe một câu tiếng Anh và trả chữ về dần; gọi hàm nhận được để dừng sớm. */
export function dictate({ onText, onEnd }: Handlers): () => void {
  const recognition = createRecognition()
  if (!recognition) {
    onEnd('Trình duyệt này không nhận dạng được giọng nói.')
    return () => undefined
  }
  let error: string | null = null
  recognition.lang = 'en-US'
  recognition.interimResults = true
  recognition.onresult = (e) =>
    onText(
      Array.from(e.results, (r) => r[0]?.transcript ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
  recognition.onerror = (e) => {
    if (e?.error !== 'aborted') error = ERRORS[e?.error ?? ''] ?? 'Không nhận dạng được. Hãy thử lại.'
  }
  recognition.onend = () => onEnd(error)
  try {
    recognition.start()
  } catch {
    onEnd('Không bật được nhận dạng giọng nói. Hãy thử lại.')
  }
  return () => recognition.stop()
}
