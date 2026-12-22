import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSpeaker, type SpeechStatus } from '../src/lib/speaker'

const good = { name: 'Samantha' } as SpeechSynthesisVoice
const dead = { name: 'Chưa tải' } as SpeechSynthesisVoice

/** Bộ đọc giả: bỏ câu gửi trong cùng nhịp với cancel() như Safari; giọng `dead` không bao giờ đọc. */
function fakeSafari({ mute = false, error = false } = {}) {
  const heard: string[] = []
  let deaf = false
  let ending: ReturnType<typeof setTimeout>
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    resume: () => undefined,
    cancel() {
      synth.speaking = false
      clearTimeout(ending)
      deaf = true
      setTimeout(() => (deaf = false), 50)
    },
    speak(u: SpeechSynthesisUtterance) {
      if (deaf || mute || u.voice === dead) return
      if (error) {
        u.onerror?.({} as SpeechSynthesisErrorEvent)
        return
      }
      synth.speaking = true
      heard.push(u.text)
      u.onstart?.({} as SpeechSynthesisEvent)
      ending = setTimeout(() => {
        synth.speaking = false
        u.onend?.({} as SpeechSynthesisEvent)
      }, 1000)
    },
  }
  const statuses: SpeechStatus[] = []
  const speaker = createSpeaker({
    synth,
    utterance: (text) => ({ text, voice: null }) as SpeechSynthesisUtterance,
    onStatus: (s) => statuses.push(s),
  })
  const say = (text: string, voice: SpeechSynthesisVoice | null = good) => speaker.speak({ text, rate: 1, voice })
  return { heard, statuses, say, speaker }
}

describe('đọc thành tiếng', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('lần bấm đầu đọc ngay trong cú chạm', () => {
    const t = fakeSafari()
    t.say('one')
    expect(t.heard).toEqual(['one'])
    vi.advanceTimersByTime(5000)
    expect(t.statuses).toEqual(['waiting', 'speaking', 'done'])
  })
  it('bấm câu khác khi đang đọc vẫn nghe được câu mới', () => {
    const t = fakeSafari()
    t.say('one')
    vi.advanceTimersByTime(200)
    t.say('two')
    vi.advanceTimersByTime(5000)
    expect(t.heard).toEqual(['one', 'two'])
    expect(t.statuses.at(-1)).toBe('done')
  })
  it('bấm dồn dập thì chỉ đọc câu cuối', () => {
    const t = fakeSafari()
    t.say('one')
    t.say('two')
    vi.advanceTimersByTime(20)
    t.say('three')
    vi.advanceTimersByTime(5000)
    expect(t.heard).toEqual(['one', 'three'])
  })
  it('giọng đã chọn không dùng được thì chuyển sang giọng mặc định', () => {
    const t = fakeSafari()
    t.say('one', dead)
    vi.advanceTimersByTime(5000)
    expect(t.heard).toEqual(['one'])
    expect(t.statuses).not.toContain('failed')
  })
  it('máy không đọc được thì báo lỗi một lần', () => {
    for (const options of [{ mute: true }, { error: true }]) {
      const t = fakeSafari(options)
      t.say('one')
      vi.advanceTimersByTime(10000)
      expect(t.statuses).toEqual(['waiting', 'failed'])
    }
  })
  it('dừng giữa chừng không bị coi là lỗi', () => {
    const t = fakeSafari({ mute: true })
    t.say('one')
    t.speaker.stop()
    vi.advanceTimersByTime(10000)
    expect(t.statuses).toEqual(['waiting', 'idle'])
  })
})
