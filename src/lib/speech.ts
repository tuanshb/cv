export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

// Trình duyệt nạp danh sách giọng bất đồng bộ; gọi sớm để có sẵn khi bấm loa.
if (canSpeak) speechSynthesis.getVoices()

export function speak(text: string): void {
  if (!canSpeak) return
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  const voice = speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === 'en-US')
  if (voice) utterance.voice = voice
  speechSynthesis.speak(utterance)
}
