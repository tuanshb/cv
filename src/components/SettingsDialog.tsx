import { KeyRound, Volume2, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import {
  canSpeak,
  genderStore,
  RATES,
  rateStore,
  sourceStore,
  speak,
  useSpeechState,
  useVoices,
  voiceStore,
  type VoiceSource,
} from '../lib/speech'
import { useCollectionKind } from '../hooks/useCollectionKind'
import { useApiKeys } from '../lib/ai/keys'
import { openPanel } from '../lib/panels'
import type { SpeechStatus } from '../lib/speaker'
import { useStore } from '../lib/store'
import { themeStore, useTheme, type Theme } from '../lib/theme'
import { accentOf, englishVoices, pickVoice, type Gender } from '../lib/voices'
import { Modal } from './Modal'
import { NO_SOUND_TIP, UNSUPPORTED } from './SpeechNotice'

interface ChoiceProps<T> {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  children?: ReactNode
}

function Choice<T extends string | number>({ label, options, value, onChange, children }: ChoiceProps<T>) {
  const name = useId()
  return (
    <fieldset className="mt-5">
      <legend className="font-bold text-heading">{label}</legend>
      <div className="mt-2 flex gap-1 rounded-xl bg-tint p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex h-10 flex-1 cursor-pointer items-center justify-center rounded-lg text-center text-sm has-checked:bg-navy has-checked:font-semibold has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-link"
          >
            <input
              type="radio"
              name={name}
              checked={o.value === value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
      {children}
    </fieldset>
  )
}

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'female', label: 'Nữ' },
  { value: 'male', label: 'Nam' },
]
const SOURCES: { value: VoiceSource; label: string }[] = [
  { value: 'ready', label: 'Tạo sẵn' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'device', label: 'Của máy' },
]
const SOURCE_NOTE: Record<VoiceSource, string> = {
  ready:
    'Giọng AI Kokoro đã tạo sẵn cho các bài học, không cần key. Mục chưa có bài thì đọc bằng giọng của máy.',
  gemini:
    'Tạo bằng key Gemini của bạn khi bấm loa rồi lưu trên máy, nghe lại không tốn lượt. Hết lượt thì dùng giọng tạo sẵn hoặc giọng của máy.',
  device: 'Giọng có sẵn của trình duyệt.',
}
const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Theo máy' },
  { value: 'light', label: 'Sáng' },
  { value: 'dark', label: 'Tối' },
]

function voiceNote(gender: Gender, picked: ReturnType<typeof pickVoice>): string {
  if (!picked) return 'Máy chưa báo giọng tiếng Anh Mỹ nào, nên sẽ đọc bằng giọng mặc định.'
  if (picked.matched) return `Đang dùng giọng ${picked.voice.name}.`
  const wanted = gender === 'female' ? 'nữ' : 'nam'
  return `Không nhận ra giọng ${wanted} tiếng Anh Mỹ trên máy này, nên đang dùng giọng ${picked.voice.name}.`
}

/** Câu nghe thử lấy từ một bài đã có giọng đọc sẵn. */
const SAMPLES = {
  phrases: { text: 'Can we run over the schedule one more time?', lesson: { collection: 'everyday-american', id: 1073 } },
  words: { text: 'It took an hour to clean up the mess.', lesson: { collection: 'vocab-5000', id: 5 } },
  grammar: {
    text: 'If I had more time, I would learn the piano.',
    lesson: { collection: 'grammar', id: 66 },
  },
}

function VoiceList({ voices }: { voices: readonly SpeechSynthesisVoice[] }) {
  const name = useId()
  const chosen = useStore(voiceStore)
  const list = englishVoices(voices)
  if (list.length === 0) return null
  const known = list.some((v) => v.voiceURI === chosen)
  const rows = [
    { uri: '', title: 'Tự động', detail: 'theo lựa chọn Nam/Nữ ở trên' },
    ...list.map((v) => ({ uri: v.voiceURI, title: v.name, detail: accentOf(v.lang) })),
  ]
  return (
    <fieldset className="mt-5">
      <legend className="font-bold text-heading">Chọn giọng cụ thể</legend>
      <p className="mt-1 text-sm text-muted">
        Máy này có {list.length} giọng. Chạm vào một giọng để nghe thử.
      </p>
      <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-line">
        {rows.map((row) => (
          <label
            key={row.uri}
            className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line px-4 py-2 last:border-b-0 has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-link"
          >
            <input
              type="radio"
              name={name}
              checked={known ? row.uri === chosen : row.uri === ''}
              onChange={() => {
                voiceStore.set(row.uri)
                void speak(SAMPLES.phrases.text)
              }}
              className="size-4 shrink-0 accent-navy"
            />
            <span className="min-w-0">
              <span className="block font-semibold break-words text-heading">{row.title}</span>
              <span className="block text-sm text-muted">{row.detail}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const STATUS: Partial<Record<SpeechStatus, string>> = {
  waiting: 'Đang gọi giọng đọc…',
  speaking: 'Máy báo đang đọc.',
  done: 'Máy báo đã đọc xong.',
  failed: 'Máy không đọc được câu này.',
}

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { words, grammar } = useCollectionKind()
  const sample = grammar ? SAMPLES.grammar : words ? SAMPLES.words : SAMPLES.phrases
  const gender = useStore(genderStore)
  const speed = useStore(rateStore)
  const theme = useTheme()
  const source = useStore(sourceStore)
  const voices = useVoices()
  const chosen = useStore(voiceStore)
  const own = voices.find((v) => v.voiceURI === chosen)
  const status = STATUS[useSpeechState().status]
  const { keys } = useApiKeys()
  const hasGemini = keys.some((k) => k.provider === 'gemini' && k.enabled && k.models.voice)
  const listed = source === 'device' && canSpeak

  return (
    <Modal
      label="Cài đặt"
      onDismiss={onClose}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md rounded-2xl shadow-2xl"
    >
      <div className="px-5 pt-3 pb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-heading">Cài đặt</h2>
          <button
            type="button"
            aria-label="Đóng cài đặt"
            onClick={onClose}
            className="-mr-2 grid size-11 place-items-center rounded-full"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <Choice label="Nguồn giọng đọc" options={SOURCES} value={source} onChange={sourceStore.set}>
          <p className="mt-2 text-sm text-muted">{SOURCE_NOTE[source]}</p>
          {source === 'gemini' && !hasGemini && (
            <button
              type="button"
              onClick={() => openPanel('api')}
              className="mt-1 h-10 text-sm font-semibold text-link underline"
            >
              Nhập key Gemini
            </button>
          )}
        </Choice>
        <Choice
          label="Giọng"
          options={GENDERS}
          value={gender}
          onChange={(next) => {
            genderStore.set(next)
            // Chọn Nam/Nữ nghĩa là muốn quay lại chế độ tự động.
            voiceStore.set('')
          }}
        >
          {listed && (
            <p className="mt-2 text-sm text-muted">
              {own
                ? `Đang dùng giọng ${own.name} bạn đã chọn.`
                : voiceNote(gender, pickVoice(voices, gender))}
            </p>
          )}
        </Choice>
        {source === 'device' && !canSpeak && <p className="mt-2 text-sm text-muted">{UNSUPPORTED}</p>}
        {listed && <VoiceList voices={voices} />}
        <Choice label="Tốc độ đọc" options={RATES} value={speed} onChange={rateStore.set} />
        <button
          type="button"
          onClick={() => void speak(sample.text, sample.lesson)}
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-heading"
        >
          <Volume2 className="size-5" aria-hidden="true" />
          Nghe thử
        </button>
        <p className="mt-2 text-sm text-muted">
          {status && <strong role="status">{status} </strong>}
          {NO_SOUND_TIP}
        </p>
        <Choice label="Màu nền" options={THEMES} value={theme} onChange={themeStore.set} />
        <button
          type="button"
          onClick={() => openPanel('api')}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-heading"
        >
          <KeyRound className="size-5" aria-hidden="true" />
          Quản lý API
        </button>
      </div>
    </Modal>
  )
}
