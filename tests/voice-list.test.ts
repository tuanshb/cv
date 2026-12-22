import { expect, it } from 'vitest'
import { accentOf, englishVoices } from '../src/lib/voices'

const voice = (name: string, lang: string) => ({ name, lang, voiceURI: `${name}.${lang}` })

it('liệt kê giọng tiếng Anh: Mỹ trước, giọng cứng cuối, bỏ giọng hiệu ứng và giọng trùng', () => {
  const list = englishVoices([
    voice('Eddy (English (US))', 'en-US'),
    voice('Bells', 'en-US'),
    voice('Linh', 'vi-VN'),
    voice('Daniel', 'en-GB'),
    voice('Samantha', 'en-US'),
    voice('Samantha', 'en-US'),
    voice('English United States', 'en_US'),
  ])
  expect(list.map((v) => v.name)).toEqual([
    'English United States',
    'Samantha',
    'Daniel',
    'Eddy (English (US))',
  ])
})

it('ghi tên vùng của giọng bằng tiếng Việt', () => {
  expect(accentOf('en-US')).toBe('tiếng Anh Hoa Kỳ')
  expect(accentOf('en_GB')).toBe('tiếng Anh Vương quốc Anh')
  expect(accentOf('en')).toBe('tiếng Anh')
})
