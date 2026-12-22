import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { moveKey, removeKey, setEnabled, testKey, useApiKeys } from '../../lib/ai/keys'
import { PROVIDERS } from '../../lib/ai/providers'
import type { ApiKey } from '../../lib/ai/types'
import { formatNumber } from '../../lib/text'
import { Modal } from '../Modal'
import { KeyForm } from './KeyForm'
import { PasswordBox } from './PasswordBox'

const small =
  'h-10 rounded-full border border-line px-3.5 text-sm font-semibold text-heading disabled:opacity-40'

function KeyCard({
  apiKey: k,
  first,
  last,
  onEdit,
}: {
  apiKey: ApiKey
  first: boolean
  last: boolean
  onEdit: () => void
}) {
  const [test, setTest] = useState<{ busy: boolean; text: string }>({ busy: false, text: '' })
  const [confirm, setConfirm] = useState(false)
  const check = async () => {
    setTest({ busy: true, text: 'Đang kiểm tra…' })
    try {
      const models = await testKey(k)
      const missing = Object.values(k.models).filter((m) => m && models.length > 0 && !models.includes(m))
      setTest({
        busy: false,
        text:
          missing.length > 0
            ? `Key dùng được, nhưng không thấy model ${missing.join(', ')} trong danh sách.`
            : 'Kết nối tốt, key dùng được.',
      })
    } catch (e) {
      setTest({ busy: false, text: e instanceof Error ? e.message : 'Không kiểm tra được.' })
    }
  }
  return (
    <li className="mt-3 rounded-xl border border-line p-3.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-bold break-words text-heading">{k.label}</p>
          <p className="text-sm text-muted">{PROVIDERS[k.provider].label} · key ••••••••</p>
        </div>
        <button
          type="button"
          aria-label={`Ưu tiên ${k.label} hơn`}
          disabled={first}
          onClick={() => void moveKey(k.id, -1)}
          className="grid size-10 place-items-center rounded-full disabled:opacity-30"
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Giảm ưu tiên ${k.label}`}
          disabled={last}
          onClick={() => void moveKey(k.id, 1)}
          className="grid size-10 place-items-center rounded-full disabled:opacity-30"
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-sm text-soft tabular-nums">
        {formatNumber(k.calls)} lượt gọi · {formatNumber(k.tokens)} token
      </p>
      {k.lastError && (
        <p className="mt-1 text-sm break-words text-orange-deep">
          Lỗi gần nhất ({new Date(k.lastError.at).toLocaleString('vi-VN')}): {k.lastError.text}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <label className="mr-1 flex h-10 items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={k.enabled}
            onChange={(e) => void setEnabled(k.id, e.target.checked)}
            className="size-5 accent-navy"
          />
          Bật
        </label>
        <button type="button" disabled={test.busy} onClick={() => void check()} className={small}>
          Kiểm tra kết nối
        </button>
        <button type="button" onClick={onEdit} className={small}>
          Sửa
        </button>
        <button
          type="button"
          onClick={() => (confirm ? void removeKey(k.id) : setConfirm(true))}
          className={`${small} ${confirm ? 'border-orange-deep text-orange-deep' : ''}`}
        >
          {confirm ? 'Bấm lần nữa để xoá' : 'Xoá'}
        </button>
      </div>
      {test.text && (
        <p role="status" className="mt-2 text-sm break-words text-soft">
          {test.text}
        </p>
      )}
    </li>
  )
}

export function ApiPanel({ onClose }: { onClose: () => void }) {
  const { keys, ready, locked } = useApiKeys()
  /** null: danh sách, 'new': thêm mới, còn lại: id đang sửa. */
  const [editing, setEditing] = useState<string | null>(null)
  const current = keys.find((k) => k.id === editing)

  return (
    <Modal
      label="Quản lý API"
      onDismiss={onClose}
      className="m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg rounded-2xl shadow-2xl"
    >
      <div className="px-5 pt-3 pb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-heading">Quản lý API</h2>
          <button
            type="button"
            aria-label="Đóng quản lý API"
            onClick={onClose}
            className="-mr-2 grid size-11 place-items-center rounded-full"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">
          Key chỉ lưu trên máy này và chỉ gửi tới đúng nhà cung cấp của nó. Ứng dụng dùng key từ trên xuống,
          key lỗi hoặc hết lượt thì tự chuyển sang key kế tiếp.
        </p>
        {editing !== null && !locked ? (
          <KeyForm key={editing} apiKey={current ?? null} onDone={() => setEditing(null)} />
        ) : (
          <>
            {ready && keys.length === 0 && (
              <p className="mt-4 rounded-xl bg-tint px-4 py-3 text-[15px]">
                Chưa có key nào. Bài học, đáp án và Flashcard vẫn dùng bình thường; key chỉ cần cho phần AI
                chấm bài và giọng Gemini.
              </p>
            )}
            <ol>
              {keys.map((k, i) => (
                <KeyCard
                  key={k.id}
                  apiKey={k}
                  first={i === 0}
                  last={i === keys.length - 1}
                  onEdit={() => setEditing(k.id)}
                />
              ))}
            </ol>
            <button
              type="button"
              disabled={locked}
              onClick={() => setEditing('new')}
              className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-navy px-5 font-semibold text-white disabled:opacity-40"
            >
              <Plus className="size-5" aria-hidden="true" />
              Thêm key
            </button>
            <PasswordBox />
          </>
        )}
      </div>
    </Modal>
  )
}
