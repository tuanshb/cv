import { toBase64 } from './ai/vault'
import { toWav } from './wav'

export const canRecord = () => 'MediaRecorder' in window && !!navigator.mediaDevices?.getUserMedia

export interface Recording {
  blob: Blob
  /** Chữ mà trình duyệt nhận dạng được; null khi không dùng nhận dạng. */
  heard: string | null
}

interface Recognition {
  lang: string
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e?: { error?: string }) => void) | null
  onend: (() => void) | null
  interimResults: boolean
  start: () => void
  stop: () => void
}

export function createRecognition(): Recognition | null {
  const w = window as {
    SpeechRecognition?: new () => Recognition
    webkitSpeechRecognition?: new () => Recognition
  }
  const Api = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Api ? new Api() : null
}

function setSession(type: 'play-and-record' | 'playback') {
  const { audioSession } = navigator as { audioSession?: { type: string } }
  try {
    if (audioSession) audioSession.type = type
  } catch {
    // Máy không cho đổi thì vẫn ghi âm bình thường.
  }
}

/** Bắt đầu ghi âm; `recognize` bật thêm nhận dạng chữ cho key AI không nghe được âm thanh. */
export async function startRecording(recognize: boolean) {
  setSession('play-and-record')
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (e) {
    setSession('playback')
    throw e
  }
  const recorder = new MediaRecorder(stream)
  const parts: Blob[] = []
  recorder.ondataavailable = (e) => parts.push(e.data)
  const ended = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve()
  })

  const recognition = recognize ? createRecognition() : null
  let heard: string | null = null
  if (recognition) {
    recognition.lang = 'en-US'
    recognition.onresult = (e) => {
      heard = Array.from(e.results, (r) => r[0]?.transcript ?? '')
        .join(' ')
        .trim()
    }
    recognition.onerror = () => undefined
    try {
      recognition.start()
    } catch {
      // Không nhận dạng được thì vẫn có bản ghi để nghe lại.
    }
  }
  recorder.start()

  return {
    async stop(): Promise<Recording> {
      if (recorder.state !== 'inactive') recorder.stop()
      recognition?.stop()
      await ended
      stream.getTracks().forEach((t) => t.stop())
      setSession('playback')
      // Kết quả nhận dạng tới sau khi dừng một nhịp.
      if (recognition) await new Promise((r) => setTimeout(r, 800))
      return { blob: new Blob(parts, { type: recorder.mimeType }), heard }
    },
  }
}

const RATE = 16000

/** Đổi bản ghi sang WAV 16 kHz mono: mọi nhà cung cấp đều nhận, khác với định dạng riêng của Safari. */
export async function toWavBase64(blob: Blob): Promise<string> {
  const context = new OfflineAudioContext(1, 1, RATE)
  const audio = await context.decodeAudioData(await blob.arrayBuffer())
  const render = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * RATE)), RATE)
  const source = render.createBufferSource()
  source.buffer = audio
  source.connect(render.destination)
  source.start()
  const samples = (await render.startRendering()).getChannelData(0)
  const pcm = new Int16Array(samples.length)
  samples.forEach((v, i) => (pcm[i] = Math.max(-1, Math.min(1, v)) * 0x7fff))
  return toBase64(new Uint8Array(toWav(new Uint8Array(pcm.buffer), RATE)))
}
