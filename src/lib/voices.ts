export type Gender = 'female' | 'male'

export interface VoiceInfo {
  name: string
  lang: string
  default?: boolean
}

// Trình duyệt không cho biết giới tính của giọng, nên nhận theo tên giọng en-US
// trên iOS/macOS, Windows/Edge và Chrome.
const FEMALE =
  /female|samantha|ava|allison|susan|joelle|noelle|nicky|zoe|victoria|kathy|zira|jenny|aria|michelle|ana\b|emma|google us english/i
const MALE =
  /(?<!fe)male|aaron|alex|evan|nathan|tom\b|david|mark\b|guy\b|christopher|eric|roger|steffan|andrew|brian|fred/i
const ROBOTIC = /fred|kathy|victoria|compact/i
/** Giọng máy kiểu cũ của Apple: nghe rõ chữ nhưng rất cứng, nên xếp cuối danh sách. */
const STIFF = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|fred|kathy|ralph|junior)\b/i
/** Giọng hiệu ứng của Apple (chuông, bong bóng, thì thầm…), không dùng để học phát âm được. */
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical)\b/i

const regionOf = (lang: string) => lang.replace('_', '-').split('-')[1]?.toUpperCase() ?? ''
const REGIONS = new Intl.DisplayNames(['vi'], { type: 'region' })

export function accentOf(lang: string): string {
  const region = regionOf(lang)
  return /^[A-Z]{2}$/.test(region) ? `tiếng Anh ${REGIONS.of(region)}` : 'tiếng Anh'
}

/** Các giọng tiếng Anh để người học tự chọn: giọng Mỹ trước, giọng cứng sau cùng. */
export function englishVoices<V extends VoiceInfo & { voiceURI: string }>(voices: readonly V[]): V[] {
  const seen = new Set<string>()
  const rank = (v: V) => (STIFF.test(v.name) ? 2 : 0) + (regionOf(v.lang) === 'US' ? 0 : 1)
  return voices
    .filter((v) => {
      if (!/^en\b|^en_/i.test(v.lang) || NOVELTY.test(v.name) || seen.has(v.voiceURI)) return false
      seen.add(v.voiceURI)
      return true
    })
    .toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

export function genderOf(name: string): Gender | null {
  if (FEMALE.test(name)) return 'female'
  return MALE.test(name) ? 'male' : null
}

/** Giọng en-US hợp nhất; `matched` cho biết có đúng giới tính yêu cầu không. */
export function pickVoice<V extends VoiceInfo>(
  voices: readonly V[],
  gender: Gender,
): { voice: V; matched: boolean } | null {
  const us = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith('en-us'))
  const score = (v: V) =>
    (genderOf(v.name) === gender ? 8 : 0) +
    (ROBOTIC.test(v.name) ? 0 : 4) +
    (/natural|premium|enhanced|google/i.test(v.name) ? 2 : 0) +
    (v.default ? 1 : 0)
  const best = us.toSorted((a, b) => score(b) - score(a))[0]
  return best ? { voice: best, matched: genderOf(best.name) === gender } : null
}
