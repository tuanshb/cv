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
