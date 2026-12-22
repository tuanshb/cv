import { useId, useState, type FormEvent } from 'react'
import { saveKey } from '../../lib/ai/keys'
import { hearsAudio, listModels, PROVIDERS } from '../../lib/ai/providers'
import type { ApiKey, Feature, ProviderId } from '../../lib/ai/types'

const field =
  'mt-1 block h-11 w-full rounded-lg border border-line bg-surface px-3 text-base placeholder:text-muted'

const FEATURES: { id: Feature; label: string }[] = [
  { id: 'grade', label: 'Model chấm câu' },
  { id: 'pronounce', label: 'Model chấm phát âm' },
  { id: 'voice', label: 'Model giọng đọc' },
]

export function KeyForm({ apiKey, onDone }: { apiKey: ApiKey | null; onDone: () => void }) {
  const [provider, setProvider] = useState<ProviderId>(apiKey?.provider ?? 'gemini')
  const [label, setLabel] = useState(apiKey?.label ?? '')
  const [secret, setSecret] = useState('')
  const [baseUrl, setBaseUrl] = useState(apiKey?.baseUrl ?? '')
  const [models, setModels] = useState(apiKey?.models ?? PROVIDERS.gemini.models)
  const [choices, setChoices] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const id = useId()
  const info = PROVIDERS[provider]
  const custom = provider === 'custom'

  const changeProvider = (next: ProviderId) => {
    setProvider(next)
    setModels(PROVIDERS[next].models)
    setChoices([])
  }

  const badUrl = () => {
    if (!custom) return false
    const url = URL.parse(baseUrl.trim())
    return !url || (url.protocol !== 'https:' && url.hostname !== 'localhost')
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!apiKey && !secret.trim()) return setMessage('Hãy dán key vào ô bên trên.')
    if (badUrl()) return setMessage('Địa chỉ máy chủ phải bắt đầu bằng https://')
    setBusy(true)
    try {
      await saveKey(
        apiKey?.id ?? null,
        { label: label.trim() || info.label, provider, baseUrl: custom ? baseUrl.trim() : '', models },
        secret.trim(),
      )
      onDone()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không lưu được key.')
      setBusy(false)
    }
  }

  const loadModels = async () => {
    if (badUrl()) return setMessage('Địa chỉ máy chủ phải bắt đầu bằng https://')
    setBusy(true)
    setMessage('Đang kiểm tra…')
    try {
      const list = await listModels({
        provider,
        baseUrl: custom ? baseUrl.trim() : '',
        secret: secret.trim(),
        model: '',
      })
      setChoices(list)
      setMessage(`Key dùng được, có ${list.length} model. Bấm vào ô model để chọn.`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Không kiểm tra được.')
    }
    setBusy(false)
  }

  return (
    <form onSubmit={(e) => void submit(e)} autoComplete="off" className="mt-4 space-y-3.5">
      <label className="block font-semibold text-heading">
        Nhà cung cấp
        <select
          value={provider}
          disabled={apiKey !== null}
          onChange={(e) => changeProvider(e.target.value as ProviderId)}
          className={field}
        >
          {Object.values(PROVIDERS).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      {custom && (
        <label className="block font-semibold text-heading">
          Địa chỉ máy chủ
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://…/v1"
            className={field}
          />
        </label>
      )}
      <label className="block font-semibold text-heading">
        Key
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={apiKey ? 'Để trống nếu giữ key cũ' : 'Dán key vào đây'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className={field}
        />
      </label>
      {info.keyUrl && (
        <p className="text-sm text-muted">
          <a
            href={info.keyUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-link underline"
          >
            Lấy key {info.label}
          </a>
          {provider === 'gemini' &&
            '. Với gói miễn phí, Google có thể dùng nội dung bạn gửi để cải thiện sản phẩm.'}
        </p>
      )}
      <label className="block font-semibold text-heading">
        Tên gợi nhớ
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={info.label}
          maxLength={60}
          className={field}
        />
      </label>
      <datalist id={`${id}-models`}>
        {choices.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>
      {FEATURES.filter((f) => f.id !== 'voice' || provider === 'gemini').map((f) => (
        <label key={f.id} className="block font-semibold text-heading">
          {f.label}
          <input
            value={models[f.id]}
            onChange={(e) => setModels({ ...models, [f.id]: e.target.value.trim() })}
            list={`${id}-models`}
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Để trống nếu không dùng"
            className={field}
          />
          {f.id === 'pronounce' && !hearsAudio(provider) && (
            <span className="mt-1 block text-sm font-normal text-muted">
              Bên này không nghe được bản ghi âm, nên chỉ chấm theo chữ mà trình duyệt nhận dạng được.
            </span>
          )}
        </label>
      ))}
      {message && (
        <p role="status" className="text-sm break-words text-soft">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-full bg-navy px-6 font-semibold text-white disabled:opacity-40"
        >
          Lưu
        </button>
        <button
          type="button"
          disabled={busy || !secret.trim()}
          onClick={() => void loadModels()}
          className="h-11 rounded-full border border-line px-4 text-sm font-semibold text-heading disabled:opacity-40"
        >
          Kiểm tra key
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-11 rounded-full px-4 text-sm font-semibold text-heading"
        >
          Huỷ
        </button>
      </div>
    </form>
  )
}
