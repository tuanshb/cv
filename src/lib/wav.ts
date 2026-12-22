/** PCM trần không có phần đầu nên trình duyệt không phát được; thêm phần đầu WAV 16 bit mono. */
export function toWav(pcm: Uint8Array<ArrayBuffer>, rate: number): ArrayBuffer {
  const out = new ArrayBuffer(44 + pcm.length)
  const view = new DataView(out)
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + pcm.length, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, pcm.length, true)
  new Uint8Array(out).set(pcm, 44)
  return out
}
