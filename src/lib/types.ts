export interface CollectionInfo {
  id: string
  name: string
  description: string
  status: 'ready' | 'coming-soon'
  /** Bộ từ đơn học theo từng nghĩa, hoặc bộ chủ điểm ngữ pháp; bỏ trống là bộ cụm từ. */
  kind?: 'words' | 'grammar'
  total?: number
}

export interface IpaToken {
  word: string
  ipa: string
}

/** Một dòng trong index.json: đủ cho danh sách, tìm kiếm và lọc. */
export interface PhraseEntry {
  id: number
  phrase: string
  level: string
  type: string
  situations: string[]
  meanings: string[]
  alias_ids: number[]
  /** Chỉ có khi cụm đã được biên soạn bài học. */
  ipaTokens?: IpaToken[]
  /** Bộ từ đơn có sẵn IPA cho mọi từ, nên đánh dấu riêng từ đã có bài học. */
  ipa?: string
  hasLesson?: true
  /** Tên tiếng Anh, khi `phrase` là tên tiếng Việt của một chủ điểm ngữ pháp. */
  en?: string
  /** Chủ điểm ngữ pháp chính của các câu ví dụ trong bài, để lọc. */
  grammarTopics?: number[]
}

export interface LabeledId {
  id: string
  label: string
}

export interface CollectionMeta {
  version: string
  total: number
  levels: LabeledId[]
  types: LabeledId[]
  situations: string[]
  shardSize: number
  /** Tên file shard -> số bài có trong shard. */
  shards: Record<string, number>
  /** Tên gói giọng đọc tạo sẵn -> mã nội dung, để tải lại khi gói đổi. */
  audio: Record<string, string>
}

export interface Grammar {
  structure: string
  points: string[]
  /** Chủ điểm ngữ pháp của câu, chính đứng đầu. Tự gắn khi sinh dữ liệu; ghi trong bài nguồn để thay. */
  topics?: number[]
}

export interface Example {
  en: string
  vi: string
  grammar: Grammar
}

export interface RelatedPhrase {
  phrase: string
  nuance: string
}

export interface LessonLink {
  /** Đoạn chữ đúng như xuất hiện tại `where`, để giao diện gắn liên kết đúng chỗ. */
  phrase: string
  targetId: number
  /** Bộ chứa bài đích. Bỏ trống là cùng bộ với bài này. */
  collection?: string
  /** Đường dẫn trường trong bài, ví dụ `extraExamples[2].en`. */
  where: string
}

export interface LessonSource {
  id: number
  phrase: string
  level: string
  type: string
  situations: string[]
  alias_ids: number[]
  pronunciation: { ipa: string; ipaTokens: IpaToken[]; stressNote: string | null }
  meanings: { vi: string; register: string; note: string | null }[]
  explanation: {
    core: string
    usagePatterns: { pattern: string; note: string; example: Example }[]
    context: string | null
    nuances: string[]
    commonMistakes: string[]
    contrasts: { phrase: string; difference: string }[]
    origin: string | null
  }
  related: { synonyms: RelatedPhrase[]; antonyms: RelatedPhrase[]; collocations: string[] }
  forms: { variants: string[]; grammarNote: string | null }
  examples: Example[]
  extraExamples: Example[]
  dialogues: {
    context: string
    lines: { speaker: string; en: string; vi: string }[]
    grammar: Grammar
  }[]
  practice: {
    rewrite: { prompt: string; hint: string; sampleAnswer: string; grammarTopics?: number[] }[]
    sampleSentences: string[]
  }
  quality: { confidence: 'high' | 'medium' | 'low'; flags: string[] }
}

export interface Lesson extends LessonSource {
  links: LessonLink[]
}

export interface WordExample extends Example {
  collocation: string
  collocationVi: string
}

export interface RelatedWord extends RelatedPhrase {
  en: string
  vi: string
}

export interface TranslateItem {
  promptVi: string
  hint: string
  sampleAnswer: string
  alsoCorrect: string[]
  grammarTopics?: number[]
}

export interface SenseImage {
  /** Gói hình của bài; `src` và `range` chỉ có trong dữ liệu sinh ra, khi nghĩa đã có hình. */
  src?: string
  /** Vị trí đầu và cuối của hình trong gói. */
  range?: [number, number]
  /** Ý tưởng hình lúc soạn bài; hình thật có thể vẽ cảnh khác. */
  alt: string
  prompt: string
}

export interface WordSense {
  senseNo: number
  partOfSpeech: string
  meaningVi: string
  register: string
  image: SenseImage
  examples: WordExample[]
  extraExplanation: { title: string; body: string }[]
  synonyms: RelatedWord[]
  antonyms: RelatedWord[]
  practice: TranslateItem[]
}

/** Bài học của bộ từ đơn: mỗi nghĩa là một đơn vị học đầy đủ. */
export interface WordLessonSource {
  id: number
  word: string
  ipa: string
  level: string
  topics: string[]
  /** Dạng bất quy tắc, để nhận ra từ đích trong câu (took, taken). */
  forms?: string[]
  pronunciation: { stressNote: string | null }
  senses: WordSense[]
  wordFamily: { word: string; partOfSpeech: string; meaningVi: string }[]
  quality: { confidence: 'high' | 'medium' | 'low'; flags: string[] }
}

export interface WordLesson extends WordLessonSource {
  links: LessonLink[]
}

/** Trong mọi đoạn chữ của bài ngữ pháp, `**chữ**` là in đậm. */
export type TheoryBlock =
  | { kind: 'formula' | 'text' | 'note'; text: string }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'example'; en: string; vi: string }

export type GrammarTaskType = 'fill' | 'rewrite' | 'translate'

export interface GrammarTask {
  type: GrammarTaskType
  /** Câu có chỗ trống `___`, câu cần viết lại, hoặc câu tiếng Việt. */
  prompt: string
  hint: string
  /** Đáp án đúng, câu đầu là đáp án gợi ý. */
  answers: string[]
  note: string
}

/** Bài học của một chủ điểm ngữ pháp. */
export interface GrammarLessonSource {
  id: number
  goal: string
  /** Chủ điểm nên học trước và học tiếp theo. */
  before: number[]
  next: number[]
  sections: { title: string; blocks: TheoryBlock[] }[]
  /** `words` là từ có trong Vocab 5000, để kiểm tra câu không khó hơn cấp của chủ điểm. */
  examples: (Example & {
    words: string[]
    /** Bài Vocab 5000 của từng từ trong `words`; chỉ có trong dữ liệu sinh ra. */
    vocab?: { word: string; id: number; level: string }[]
  })[]
  /** Hình của chủ điểm quan trọng; `src` và `range` chỉ có trong dữ liệu sinh ra. */
  figure?: { alt: string; lines: string[]; note: string; src?: string; range?: [number, number] }
  mistakes: { wrong: string; right: string; why: string }[]
  tip: string
  practice: GrammarTask[]
  quality: { confidence: 'high' | 'medium' | 'low'; flags: string[] }
}

export interface GrammarLesson extends GrammarLessonSource {
  links: LessonLink[]
}
