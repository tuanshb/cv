import type { SpeechStatus } from './speaker'

/** WAV rỗng, phát ngay trong cú chạm để Safari cho phép phát tiếp sau khi tải xong âm thanh. */
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='

/** Phát file âm thanh bằng một thẻ audio duy nhất, vì Safari cấp quyền phát theo từng thẻ. */
export function createPlayer(onStatus: (status: SpeechStatus) => void) {
  const audio = new Audio()
  let primed = false
  let url = ''
  let turn = 0

  function stop() {
    turn++
    audio.pause()
  }

  return {
    stop,
    /** Gọi ngay trong cú chạm khi còn phải chờ tải. */
    prime() {
      if (primed) return
      primed = true
      audio.src = SILENCE
      audio.play().catch(() => undefined)
    },
    /** Trả về false nếu máy không phát được file này. */
    async play(bytes: BlobPart, mime: string, rate: number): Promise<boolean> {
      stop()
      const mine = turn
      primed = true
      URL.revokeObjectURL(url)
      url = URL.createObjectURL(new Blob([bytes], { type: mime }))
      audio.src = url
      audio.defaultPlaybackRate = rate
      audio.playbackRate = rate
      audio.onended = () => {
        if (mine === turn) onStatus('done')
      }
      try {
        await audio.play()
        if (mine === turn) onStatus('speaking')
        return true
      } catch {
        // Bị câu khác chen vào thì không phải lỗi.
        return mine !== turn
      }
    },
  }
}
