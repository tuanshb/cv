import { Lock } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { openVault, resetVault, setPassword, useApiKeys } from '../../lib/ai/keys'

const field =
  'mt-2 block h-11 w-full rounded-lg border border-line bg-surface px-3 text-base placeholder:text-muted'
const plain = 'h-11 rounded-full px-4 text-sm font-semibold text-heading'
const MIN = 6

/** Mã hoá key bằng mật khẩu tự đặt: có sẵn chỗ đặt nhưng không bắt buộc. */
export function PasswordBox() {
  const { locked, hasPassword } = useApiKeys()
  const [value, setValue] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const run = async (work: () => Promise<string>) => {
    setBusy(true)
    setMessage('')
    try {
      setMessage(await work())
      setValue('')
    } catch {
      setMessage('Không thực hiện được. Hãy thử lại.')
    }
    setBusy(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (locked) void run(async () => ((await openVault(value)) ? 'Đã mở khoá.' : 'Mật khẩu không đúng.'))
    else if (value.length < MIN) setMessage(`Mật khẩu cần ít nhất ${MIN} ký tự.`)
    else
      void run(async () => {
        await setPassword(value)
        return 'Đã mã hoá key. Mỗi lần mở lại ứng dụng, bạn nhập mật khẩu này trước khi dùng AI.'
      })
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-xl border border-line p-4">
      <h3 className="flex items-center gap-2 font-bold text-heading">
        <Lock className="size-4" aria-hidden="true" />
        {locked ? 'Key đang khoá' : 'Mã hoá key bằng mật khẩu'}
      </h3>
      <p className="mt-1 text-sm text-muted">
        {locked
          ? 'Nhập mật khẩu bạn đã đặt để dùng các tính năng AI.'
          : hasPassword
            ? 'Key đang được mã hoá. Nhập mật khẩu mới nếu muốn đổi.'
            : 'Nên đặt nếu người khác cũng dùng máy này. Không bắt buộc.'}
      </p>
      <input
        type="password"
        aria-label="Mật khẩu bảo vệ key"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete={locked ? 'current-password' : 'new-password'}
        placeholder="Mật khẩu"
        className={field}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || !value}
          className="h-11 rounded-full border border-line px-5 text-sm font-semibold text-heading disabled:opacity-40"
        >
          {busy ? 'Đang xử lý…' : locked ? 'Mở khoá' : hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}
        </button>
        {hasPassword && !locked && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await setPassword(null)
                return 'Đã bỏ mật khẩu.'
              })
            }
            className={plain}
          >
            Bỏ mật khẩu
          </button>
        )}
        {locked && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              confirm ? void run(async () => (await resetVault(), 'Đã xoá mọi key.')) : setConfirm(true)
            }
            className={plain}
          >
            {confirm ? 'Bấm lần nữa để xoá mọi key' : 'Quên mật khẩu'}
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-2 text-sm text-soft">
          {message}
        </p>
      )}
    </form>
  )
}
