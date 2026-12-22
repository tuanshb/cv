import { Volume2, X } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import {
  canSpeak,
  genderStore,
  RATES,
  rateStore,
  speak,
  useSpeechState,
  useVoices,
  voiceStore,
} from '../lib/speech'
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

const SAMPLE = 'Our meeting ran over by twenty minutes.'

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
      <p className="mt-1 text-sm text-muted">Máy này có {list.length} giọng. Chạm vào một giọng để nghe thử.</p>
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
                speak(SAMPLE)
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
  const gender = useStore(genderStore)
  const speed = useStore(rateStore)
  const theme = useTheme()
  const voices = useVoices()
  const chosen = useStore(voiceStore)
  const own = voices.find((v) => v.voiceURI === chosen)
  const status = STATUS[useSpeechState().status]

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
        {canSpeak ? (
          <>
            <Choice
              label="Giọng đọc"
              options={GENDERS}
              value={gender}
              onChange={(next) => {
                genderStore.set(next)
                // Chọn Nam/Nữ nghĩa là muốn quay lại chế độ tự động.
                voiceStore.set('')
              }}
            >
              <p className="mt-2 text-sm text-muted">
                {own ? `Đang dùng giọng ${own.name} bạn đã chọn.` : voiceNote(gender, pickVoice(voices, gender))}
              </p>
            </Choice>
            <VoiceList voices={voices} />
            <Choice label="Tốc độ đọc" options={RATES} value={speed} onChange={rateStore.set} />
            <button
              type="button"
              onClick={() => speak(SAMPLE)}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-heading"
            >
              <Volume2 className="size-5" aria-hidden="true" />
              Nghe thử
            </button>
            <p className="mt-2 text-sm text-muted">
              {status && <strong role="status">{status} </strong>}
              {NO_SOUND_TIP}
            </p>
          </>
        ) : (
          <p className="mt-4 text-muted">{UNSUPPORTED}</p>
        )}
        <Choice label="Màu nền" options={THEMES} value={theme} onChange={themeStore.set} />
      </div>
    </Modal>
  )
}
