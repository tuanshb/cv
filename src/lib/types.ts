export interface CollectionInfo {
  id: string
  name: string
  description: string
  status: 'ready' | 'coming-soon'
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
    rewrite: { prompt: string; hint: string; sampleAnswer: string }[]
    sampleSentences: string[]
  }
  quality: { confidence: 'high' | 'medium' | 'low'; flags: string[] }
}

export interface Lesson extends LessonSource {
  links: LessonLink[]
}
