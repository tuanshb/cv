export type SpeechStatus = 'idle' | 'waiting' | 'speaking' | 'done' | 'failed' | 'unsupported'

export interface SpeechRequest {
  text: string
  rate: number
  voice: SpeechSynthesisVoice | null
}

/** Safari bỏ câu được xếp hàng ngay sau cancel(), nên phải chờ một nhịp (WebKit 238189). */
const AFTER_CANCEL = 150
/** Quá chừng này mà máy chưa bắt đầu đọc thì coi như câu đã bị nuốt. */
const START_TIMEOUT = 2500

interface Engine {
  synth: Pick<SpeechSynthesis, 'speaking' | 'pending' | 'paused' | 'speak' | 'cancel' | 'resume'>
  utterance: (text: string) => SpeechSynthesisUtterance
  onStatus: (status: SpeechStatus) => void
}

/**
 * Đọc một câu và biết được máy có đọc thật không. Danh sách giọng của trình duyệt
 * có thể chứa giọng không dùng được, nên lần hai bỏ giọng đã chọn và để máy tự lo.
 */
export function createSpeaker({ synth, utterance, onStatus }: Engine) {
  let turn = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  // Giữ tham chiếu: trình duyệt có thể dọn câu đang đọc và ngắt tiếng giữa chừng.
  let current: SpeechSynthesisUtterance | null = null

  function stop(): boolean {
    turn++
    clearTimeout(timer)
    current = null
    const busy = synth.speaking || synth.pending
    if (busy) synth.cancel()
    return busy
  }

  function start(request: SpeechRequest, retry: boolean) {
    const mine = turn
    const u = utterance(request.text)
    u.lang = 'en-US'
    u.rate = request.rate
    if (request.voice) u.voice = request.voice

    const fail = () => {
      if (mine !== turn) return
      const busy = stop()
      if (!retry) {
        onStatus('failed')
        return
      }
      const again = () => start({ ...request, voice: null }, false)
      if (busy) timer = setTimeout(again, AFTER_CANCEL)
      else again()
    }
    u.onstart = () => {
      if (mine !== turn) return
      clearTimeout(timer)
      onStatus('speaking')
    }
    u.onend = () => {
      if (mine !== turn) return
      clearTimeout(timer)
      current = null
      onStatus('done')
    }
    u.onerror = fail
    timer = setTimeout(fail, START_TIMEOUT)
    current = u
    if (synth.paused) synth.resume()
    synth.speak(current)
  }

  return {
    speak(request: SpeechRequest) {
      const busy = stop()
      onStatus('waiting')
      // Khi máy đang rảnh phải đọc ngay trong lúc xử lý cú chạm, nếu không iPhone sẽ chặn.
      if (busy) timer = setTimeout(() => start(request, true), AFTER_CANCEL)
      else start(request, true)
    },
    stop() {
      stop()
      onStatus('idle')
    },
  }
}
