import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { packName, readPack } from '../src/lib/audio-pack'
import { AUDIO_DIR } from '../scripts/lib/source'

it('mọi gói giọng đọc đều đọc được và mỗi câu là một đoạn mp3', () => {
  const dir = join(AUDIO_DIR, 'everyday-american')
  const names = readdirSync(dir)
  expect(names).toContain(packName(1, 'female'))
  expect(names).toContain(packName(1073, 'male'))
  for (const name of names) {
    const pack = readPack(new Uint8Array(readFileSync(join(dir, name))).buffer)
    expect(pack.size).toBeGreaterThan(10)
    // Khung mp3 luôn bắt đầu bằng 11 bit 1.
    for (const [text, clip] of pack) expect([text, clip[0], (clip[1] ?? 0) >> 5]).toEqual([text, 0xff, 7])
  }
})
