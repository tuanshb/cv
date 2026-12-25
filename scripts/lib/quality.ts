import { createHash } from 'node:crypto'
import { dictionary } from 'cmu-pronouncing-dictionary'
import english from 'dictionary-en'
import vietnamese from 'dictionary-vi'
import nspell from 'nspell'
import { tokenize } from '../../src/lib/forms'
import { fold } from '../../src/lib/text'
import type { Example, GrammarLessonSource, LessonSource, WordLessonSource } from '../../src/lib/types'

/** Kiểm tra chất lượng nội dung bằng máy. Tiêu chí đầy đủ ở docs/QUALITY.md. */
export interface Finding {
  id: number
  level: 'error' | 'warn'
  message: string
}

// ---------- Nhận ra cụm đang học trong câu, kể cả khi chia động từ hay tách cụm ----------

const IRREGULAR = `be am is are was were been being|have has had having|do does did done|go goes went gone
get got gotten|make made|take took taken|come came|give gave given|run ran|hang hung|bring brought|catch caught
think thought|buy bought|fight fought|teach taught|seek sought|feel felt|keep kept|sleep slept|oversleep overslept
sweep swept|leave left|lose lost|lie lay lain lying|pay paid|say said|tell told|sell sold|hold held|find found
stand stood|understand understood|see saw seen|know knew known|grow grew grown|throw threw thrown|blow blew blown
draw drew drawn|fly flew flown|show shown|break broke broken|speak spoke spoken|steal stole stolen
choose chose chosen|freeze froze frozen|wake woke woken|drive drove driven|ride rode ridden|rise rose risen
write wrote written|eat ate eaten|fall fell fallen|beat beaten|bite bit bitten|hide hid hidden|forget forgot forgotten
sing sang sung|drink drank drunk|swim swam swum|begin began begun|ring rang rung|sink sank sunk|stick stuck
strike struck|dig dug|win won|spin spun|swing swung|sit sat|spit spat|shoot shot|light lit|meet met|feed fed
lead led|read|bend bent|build built|lend lent|send sent|spend spent|deal dealt|mean meant|hear heard|become became
wear wore worn|tear tore torn|swear swore sworn|bear bore born|shake shook shaken|foot feet|tooth teeth|child children
man men|woman women|life lives|knife knives|good better best|bad worse worst|die dying|tie tying|can could ca|will would wo`
const LEMMA = new Map(
  IRREGULAR.split(/[|\n]/).flatMap((group) => {
    const words = group.trim().split(' ')
    return words.map((w) => [w, words[0] ?? w] as const)
  }),
)

/** Dạng quá khứ và phân từ bất quy tắc, gồm cả động từ không đổi dạng. */
const PAST = new Set([
  ...IRREGULAR.split(/[|\n]/).flatMap((g) => g.trim().split(' ').slice(1)),
  ...'put cut read hit let set shut hurt cost quit bet beat'.split(' '),
])

function lemma(word: string): string {
  const known = LEMMA.get(word)
  if (known) return known
  if (word.length <= 3) return word
  const base = word
    .replace(/(?<=[^aeiou])ies$|(?<=[^aeiou])ied$/, 'y')
    .replace(/(?<=ss|x|ch|sh|o)es$/, '')
    .replace(/(?<=[^su])s$/, '')
    .replace(/(?:ing|ed)$/, (m, at: number) => (at >= 2 ? '' : m))
  const stem = base.replace(/(?<=..)([^aeiouls])\1$/, '$1').replace(/e$/, '')
  return LEMMA.get(stem) ?? LEMMA.get(`${stem}e`) ?? stem
}

const SLOTS = new Set(
  `someone somebody something someone's somebody's one's a an the i you he she we they it me him us them this that
my your his her our their be to of and or`.split(/\s/),
)
const SELF = /^(my|your|him|her|it|our|them|one)sel(f|ves)$/

function words(text: string): string[] {
  return tokenize(text.replace(/(?<=\w)-(?=\w)/g, ' '))
    .flatMap(({ text: t }) =>
      SLOTS.has(t)
        ? [t]
        : t
            .replace(/n't$/, " n't")
            .replace(/'(s|re|m|ll|ve|d)$/, ' ')
            .split(' '),
    )
    .filter(Boolean)
    .map((w) => (SELF.test(w) ? 'self' : SLOTS.has(w) ? w : lemma(w)))
}

/** Các chuỗi từ chính phải xuất hiện đúng thứ tự thì mới coi là có dùng cụm. */
export function keyForms(l: Pick<LessonSource, 'phrase' | 'forms'>): string[][] {
  const names = l.phrase.replace(/\[blank\]|~/g, ' ').split(/\s+\/\s+/)
  const forms = [...names, ...l.forms.variants].map((name) => {
    const all = words(name.replace(/\([^)]*\)/g, ' '))
    const main = all.filter((w) => !SLOTS.has(w))
    return main.length > 0 ? main : all
  })
  return forms.filter((f) => f.length > 0)
}

export function usesPhrase(text: string, forms: string[][], gap = 5): boolean {
  const ws = words(text)
  return forms.some((form) =>
    ws.some((w, start) => {
      if (w !== form[0]) return false
      let at = start
      for (const next of form.slice(1)) {
        const found = ws.indexOf(next, at + 1)
        if (found < 0 || found - at > gap + 1) return false
        at = found
      }
      return true
    }),
  )
}

// ---------- Phiên âm ----------

const ARPA: Record<string, string> = {
  AA: 'ɑ',
  AE: 'æ',
  AH: 'ʌ',
  AO: 'ɑ',
  AW: 'aʊ',
  AY: 'aɪ',
  EH: 'ɛ',
  ER: 'ər',
  EY: 'eɪ',
  IH: 'ɪ',
  IY: 'i',
  OW: 'oʊ',
  OY: 'ɔɪ',
  UH: 'ʊ',
  UW: 'u',
  B: 'b',
  CH: 'tʃ',
  D: 'd',
  DH: 'ð',
  F: 'f',
  G: 'g',
  HH: 'h',
  JH: 'dʒ',
  K: 'k',
  L: 'l',
  M: 'm',
  N: 'n',
  NG: 'ŋ',
  P: 'p',
  R: 'r',
  S: 's',
  SH: 'ʃ',
  T: 't',
  TH: 'θ',
  V: 'v',
  W: 'w',
  Y: 'j',
  Z: 'z',
  ZH: 'ʒ',
}
const WEAK: Record<string, string> = {
  // CMU chép nhầm nguyên âm, khác cả "swank"
  psyche: 'saɪk', swanky: 'swæŋki',
  to: 'tə',
  for: 'fər',
  of: 'əv',
  the: 'ði ðə',
  a: 'ə',
  an: 'ən',
  and: 'ən ənd',
  your: 'jər',
  here: 'hɪr',
  't-shirt': 'tiʃɜrt', // từ điển CMU ghi nhầm âm sh thành s
  gibberish: 'dʒɪbərɪʃ', // từ điển CMU chỉ có cách đọc g cứng, ít người Mỹ dùng
  you: 'jə',
  can: 'kən',
  at: 'ət',
  are: 'ər',
  from: 'frəm',
  "ya'": 'jə',
  ya: 'jə',
  doin: 'duɪn',
  them: 'ðəm',
  as: 'əz',
  that: 'ðət',
  have: 'əv həv',
  has: 'əz həz',
  into: 'ɪntə',
  some: 'səm',
}

/** Đưa mọi khác biệt vô hại (trọng âm, độ dài, cot/caught, âm yếu, t vỗ) về một dạng. */
function plainIpa(ipa: string): string {
  return ipa
    .normalize('NFC')
    .replace(/ɔ\./g, 'ɑ') // "drawing" /ˈdrɔ.ɪŋ/: hai âm tiết, không phải nguyên âm đôi ɔɪ
    .replace(/[ˈˌː.\s()/]/g, '')
    .replace(/ɡ/g, 'g')
    .replace(/ɹ/g, 'r')
    .replace(/ɚ|ɝ|ɜr|ʌr/g, 'ər')
    .replace(/ʌ|ə/g, 'ɪ')
    .replace(/ɔ(?!ɪ)|ɒ/g, 'ɑ')
    .replace(/oʊr/g, 'ɑr')
    .replace(/e(?!ɪ)/g, 'ɛ')
    .replace(/ɾ|d/g, 't')
    .replace(/ʊr/g, 'ur')
    .replace(/ɪl|ɪn|ɪm/g, (m) => m.slice(1))
}

/** `null` nghĩa là từ điển không có từ này nên không đối chiếu được. */
export function ipaMatches(word: string, ipa: string): boolean | null {
  // Từ có chữ số như "2fer": bỏ số đi thì thành từ khác
  if (/\d/.test(word)) return null
  const w = word
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^a-z']+|[^a-z']+$/g, '')
    .replace(/^vs$/, 'versus')
  const dict = dictionary as Record<string, string | undefined>
  const known: string[] = []
  for (let i = 0; ; i++) {
    const arpa = dict[i === 0 ? w : `${w}(${i})`] ?? (i === 1 ? '' : undefined)
    if (arpa === undefined) break
    if (arpa)
      known.push(
        arpa
          .split(' ')
          .map((p) => ARPA[p.replace(/\d/, '')] ?? '?')
          .join(''),
      )
  }
  known.push(...(WEAK[w]?.split(' ') ?? []))
  if (known.length === 0) return null
  return known.some((k) => plainIpa(k) === plainIpa(ipa))
}

// ---------- Chính tả ----------

const en = nspell(english)
for (const w of [
  'okay',
  'gonna',
  'wanna',
  'gotta',
  'hangout',
  'yep',
  'nope',
  'ish',
  'meds',
  'doin',
  'ya',
  'backflips',
  'brainer',
  'brainers',
  'noob',
  'noobs',
  'legit',
  'dwelled',
  'creeped',
  'treehouse',
  'geeked',
  'tupperware',
  'sixish',
  'sevenish',
  'eightish',
  'tenish',
  'noonish',
  'thirtyish',
  'fortyish',
  // "weird someone out" dùng weird như động từ
  'weirds',
  'snuck',
  'ands',
  'se',
  'cozying',
  'cozied',
  'unturned', 'amped', 'curveball', 'curveballs', 'darndest', 'spick', 'bootstrapper', 'bootstrappers', 'potahto', 'potayto', 'urbanite', 'urbanites', 'charley', 'vacay', 'vacays', 'cartoonesque', 'bougie', '2fer', '2fers', 'hubristic', 'wishy', 'wishy-washy',
  'nitty',
  'nitty-gritty',
  'stuffer',
  'stuffers',
  'doo',
  'duked',
  'dukes',
  'duking',
  'cringeworthy',
  'cringey',
  'pinky',
  'weirded',
  'weirding',
])
  en.add(w)
const vi = nspell(vietnamese)
const viWords = new Set(
  new TextDecoder()
    .decode(vietnamese.dic)
    .split('\n')
    .map((w) => toneless(w.split('/')[0] ?? '')),
)
for (const w of ['phượt', 'trừu', 'ing', 'ừm', 'nguôi', 'ngoai', 'cược', 'cún', 'nghía', 'điềm', 'sạc', 'xịn', 'tàm', 'ê-kíp', 'mẩu', 'rôn', 'sô-cô-la', 'catalô', 'ắc-quy', 'chỏi', 'cốc-tai', 'đô-la', 'vin', 'ga-ra', 'ghi-ta', 'axit', 'vét-tông', 'ki-lô-mét', 'rô-bốt', 'mô-tơ', 'trỗi', 'sa-lát', 'vắc-xin', 'tuýp', 'wi-fi', 'la-de', 'nấn', 'cacbon', 'vi-rút', 'virút', 'mô-đun', 'ra-đa', 'niken', 'ô-xy', 'vali', 'canxi', 'calo', 'mô-tô', 'bu-lông']) viWords.add(toneless(w))
for (const w of ['súa', 'lóa', 'dẩu', 'rỏi']) viWords.add(toneless(w))
for (const w of ['vani']) viWords.add(toneless(w))

/** "hoà" và "hòa" đều đúng: đưa dấu thanh về cuối để so như nhau. */
function toneless(word: string): string {
  let tone = ''
  const base = word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300\u0301\u0303\u0309\u0323]/g, (m) => {
      tone = m
      return ''
    })
  return base.normalize('NFC') + tone
}

const BRITISH =
  /\b(lorry|petrol|rubbish|whilst|mum|biscuits?|at the weekend|have you got|haven't got|shan't|favourite|colour|queue|car park|mobile phone|cinema|bloke|fortnight|takeaway)\b/i

export function misspelledVietnamese(text: string): string[] {
  // Bỏ phiên âm giữa hai gạch chéo và câu sai được trích làm ví dụ cho lỗi hay mắc.
  const prose = text.replace(/\/[^/\s]+\/|“[^”]*”/g, ' ')
  return (prose.match(/[\p{L}]+(?:['’-][\p{L}]+)*/gu) ?? []).filter((w) => {
    if (/^(V|adj)-(ing|ed|pp)$/.test(w)) return false
    if (/^\p{Lu}/u.test(w) && /^[A-Za-z]+$/.test(w)) return false
    if (viWords.has(toneless(w)) || vi.correct(w)) return false
    return /[^A-Za-z'’-]/.test(w) || w.split('-').some((x) => !en.correct(x.replace(/’/g, "'")))
  })
}

export function misspelledEnglish(text: string): string[] {
  return (text.match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? []).filter((w) => {
    const plain = w.replace(/’/g, "'")
    return !en.correct(plain) && !en.correct(plain.replace(/'(s|ll|ve|d|re)$/, '')) && !/^[A-Z]/.test(w)
  })
}

// ---------- Các luật ----------

export interface Sentence {
  at: string
  en: string
}

const allExamples = (l: LessonSource): [string, Example][] => [
  ...l.explanation.usagePatterns.map((u, i): [string, Example] => [`cấu trúc ${i + 1}`, u.example]),
  ...l.examples.map((x, i): [string, Example] => [`ví dụ ${i + 1}`, x]),
  ...l.extraExamples.map((x, i): [string, Example] => [`ví dụ thêm ${i + 1}`, x]),
]

/** Câu mẫu có dùng cụm đang học. */
function modelSentences(l: LessonSource): Sentence[] {
  return [
    ...allExamples(l).map(([at, x]) => ({ at, en: x.en })),
    ...l.practice.rewrite.map((r, i) => ({ at: `đáp án ${i + 1}`, en: r.sampleAnswer })),
    ...l.practice.sampleSentences.map((s, i) => ({ at: `câu mẫu ${i + 1}`, en: s })),
  ]
}

export function englishSentences(l: LessonSource): Sentence[] {
  return [
    ...modelSentences(l),
    ...l.practice.rewrite.map((r, i) => ({ at: `đề ${i + 1}`, en: r.prompt })),
    ...l.dialogues.flatMap((d) => d.lines.map((x, i) => ({ at: `hội thoại ${i + 1}`, en: x.en }))),
  ]
}

function vietnameseTexts(l: LessonSource): string[] {
  const e = l.explanation
  return [
    ...l.meanings.flatMap((m) => [m.vi, m.note ?? '']),
    ...[e.core, e.context ?? '', e.origin ?? '', l.pronunciation.stressNote ?? '', l.forms.grammarNote ?? ''],
    ...[...e.nuances, ...e.commonMistakes, ...e.contrasts.map((c) => c.difference)],
    ...e.usagePatterns.map((u) => u.note),
    ...allExamples(l).flatMap(([, x]) => [x.vi, x.grammar.structure, ...x.grammar.points]),
    ...l.dialogues.flatMap((d) => [
      d.context,
      ...d.lines.map((x) => x.vi),
      d.grammar.structure,
      ...d.grammar.points,
    ]),
    ...[...l.related.synonyms, ...l.related.antonyms].map((r) => r.nuance),
    ...l.practice.rewrite.map((r) => r.hint),
  ]
}

const LONGEST: Record<string, number> = { A: 14, B: 18, C: 22 }

type Report = (level: Finding['level'], message: string) => void

/** Luật chung cho mọi câu tiếng Anh của một bài: không trùng, đúng chính tả, đúng dấu, không quá dài. */
export function checkEnglish(sentences: Sentence[], level: string, add: Report): void {
  const seen = new Map<string, string>()
  for (const s of sentences) {
    const key = fold(s.en)
    const twin = seen.get(key)
    if (twin) add('error', `${s.at} trùng ${twin}: ${s.en}`)
    seen.set(key, s.at)
    if (!/^["“'$\d\p{Lu}]/u.test(s.en) || !/[.!?…~]["”]?$/.test(s.en))
      add('error', `${s.at} thiếu chữ hoa đầu câu hoặc dấu cuối câu: ${s.en}`)
    for (const w of misspelledEnglish(s.en)) add('error', `${s.at} có từ lạ "${w}": ${s.en}`)
    const british = BRITISH.exec(s.en)
    if (british) add('error', `${s.at} dùng từ kiểu Anh "${british[0]}": ${s.en}`)
    const size = tokenize(s.en).length
    // Cấp CEFR (A1, B2) và cấp của bộ cụm từ (A, B) có cùng chữ đầu.
    if (size > (LONGEST[level.charAt(0)] ?? 22)) add('warn', `${s.at} dài ${size} từ: ${s.en}`)
  }
}

/** Dấu câu của mọi đoạn chữ và chính tả của phần tiếng Việt. */
export function checkTexts(vietnamese: string[], english: string[], add: Report): void {
  for (const text of [...vietnamese, ...english])
    if (/\.{4}| {2}| [,.!?;:](?!\.)/.test(text)) add('error', `lỗi dấu câu: ${text}`)
    else if (/[—–]/.test(text)) add('warn', `có gạch dài: ${text}`)
  for (const text of vietnamese)
    for (const w of misspelledVietnamese(text)) add('error', `chính tả "${w}": ${text}`)
}

export function checkQuality(l: LessonSource): Finding[] {
  const found: Finding[] = []
  const add = (level: Finding['level'], message: string) => found.push({ id: l.id, level, message })
  const forms = keyForms(l)
  const models = modelSentences(l)

  for (const s of models) if (!usesPhrase(s.en, forms)) add('error', `${s.at} không dùng cụm: ${s.en}`)
  l.practice.rewrite.forEach((r, i) => {
    if (usesPhrase(r.prompt, forms, 2)) add('error', `đề ${i + 1} đã chứa cụm: ${r.prompt}`)
  })
  for (const d of l.dialogues)
    if (!d.lines.some((x) => usesPhrase(x.en, forms))) add('error', 'hội thoại không dùng cụm')

  const sentences = englishSentences(l)
  checkEnglish(sentences, l.level, add)
  checkTexts(
    vietnameseTexts(l),
    sentences.map((s) => s.en),
    add,
  )

  const { ipa, ipaTokens } = l.pronunciation
  if (ipa !== `/${ipaTokens.map((t) => t.ipa).join(' ')}/`) add('warn', `IPA cả cụm khác IPA từng từ: ${ipa}`)
  const listed = fold(ipaTokens.map((t) => t.word).join(' ')).replace(/[^\p{L}\p{N}']/gu, '')
  if (listed !== fold(l.phrase).replace(/[^\p{L}\p{N}']/gu, '')) add('warn', 'IPA không đủ từng từ của cụm')
  for (const t of ipaTokens)
    if (ipaMatches(t.word, t.ipa) === false) add('error', `IPA "${t.word}" /${t.ipa}/ khác từ điển CMU`)

  // Phần giải ngữ pháp dạng "chữ tiếng Anh: giải thích" phải nói về chữ có thật trong câu.
  const explained: [string, string, string[]][] = [
    ...allExamples(l).map(([at, x]): [string, string, string[]] => [at, x.en, x.grammar.points]),
    ...l.dialogues.map((d): [string, string, string[]] => [
      'hội thoại',
      d.lines.map((x) => x.en).join(' '),
      d.grammar.points,
    ]),
  ]
  for (const [at, sentence, points] of explained)
    for (const p of points) {
      const head = /^([A-Za-z' ]+)(?::| là quá khứ| là phân từ| = )/.exec(p)?.[1]
      if (!head || misspelledEnglish(head).length > 0) continue
      const inside = new Set(words(sentence))
      const missing = words(head).filter((w) => !inside.has(w) && !SLOTS.has(w))
      if (missing.length > 0) add('warn', `${at}: "${head}" không có trong câu "${sentence}"`)
    }

  // Tên thì trong khung câu phải khớp với câu.
  for (const [at, x] of allExamples(l)) {
    const kind = x.grammar.structure.toLowerCase()
    const ts = tokenize(x.en).map((t) => t.text)
    const past = ts.some(
      (t) => /ed$|^(was|were|did|didn't|had|could|couldn't|would|wouldn't)$/.test(t) || PAST.has(t),
    )
    const ing = ts.some((t) => /ing$/.test(t))
    const have = ts.some((t) => /^(have|has|haven't|hasn't)$|'(ve|s)$/.test(t))
    if (
      (kind.includes('quá khứ') && !past) ||
      (kind.includes('tiếp diễn') && !ing) ||
      (kind.includes('hoàn thành') && !have) ||
      (/^(câu hỏi )?tương lai/.test(kind) && !ts.some((t) => /^(will|won't)$|'ll$/.test(t)))
    )
      add('warn', `${at}: "${x.grammar.structure}" có thể không khớp "${x.en}"`)
  }

  const starts = Map.groupBy([...l.examples, ...l.extraExamples], (x) => tokenize(x.en)[0]?.text ?? '')
  for (const [w, xs] of starts) if (xs.length > 3) add('warn', `${xs.length}/6 ví dụ cùng mở đầu bằng "${w}"`)
  if (l.quality.confidence !== 'high' || l.quality.flags.length > 0)
    add('warn', `người soạn chưa chắc: ${l.quality.flags.join('; ')}`)
  return found
}

/** Câu lặp lại hoặc gần giống nhau giữa các bài. */
export function checkRepeats(lessons: LessonSource[]): Finding[] {
  return findRepeats(lessons.map((l) => ({ id: l.id, sentences: englishSentences(l) })))
}

export function findRepeats(lessons: { id: number; sentences: Sentence[] }[]): Finding[] {
  const found: Finding[] = []
  const all = lessons.flatMap((l) =>
    l.sentences
      .filter((s) => !s.at.startsWith('hội thoại'))
      .map((s) => ({ id: l.id, ...s, key: fold(s.en), words: new Set(words(s.en)) })),
  )
  // Hai câu giống từ 75% phải có chung ít nhất một trong các từ hiếm nhất của câu ngắn hơn,
  // nên chỉ so với các câu chứa những từ đó thay vì so mọi cặp.
  const byWord = new Map<string, number[]>()
  all.forEach((s, i) => {
    for (const w of s.words) {
      const list = byWord.get(w)
      if (list) list.push(i)
      else byWord.set(w, [i])
    }
  })
  const at = (w: string) => byWord.get(w) ?? []
  for (const a of all) {
    const rare = [...a.words].sort((x, y) => at(x).length - at(y).length).slice(0, a.words.size - Math.ceil(a.words.size * 0.75) + 1)
    const near = [...new Set(rare.flatMap(at))].sort((x, y) => x - y)
    for (let size = a.words.size; size <= a.words.size + 2; size++)
      for (const i of near) {
        const b = all[i]
        if (b?.words.size !== size) continue
        if (a.id === b.id || (size === a.words.size && a.id > b.id)) continue
        const same = a.key === b.key
        if (!same && a.words.size < 5) continue
        let shared = 0
        for (const w of a.words) if (b.words.has(w)) shared++
        const score = shared / (a.words.size + b.words.size - shared)
        if (same || score >= 0.75)
          found.push({
            id: Math.max(a.id, b.id),
            level: same ? 'error' : 'warn',
            message: `${same ? 'trùng' : 'gần giống'} giữa #${a.id} và #${b.id}: "${a.en}" / "${b.en}"`,
          })
      }
  }
  return found
}

/** Mã nội dung: sửa bất kỳ chữ nào thì bài phải được rà lại. */
export const reviewCode = (l: LessonSource | WordLessonSource | GrammarLessonSource) =>
  createHash('sha256').update(JSON.stringify(l)).digest('hex').slice(0, 10)
