import { AiError } from '../../lib/ai/types'
import { openPanel } from '../../lib/panels'

/** Lỗi AI bằng tiếng Việt, kèm lối tới Quản lý API khi người dùng cần sửa ở đó. */
export function AiMessage({ error }: { error: unknown }) {
  const known = error instanceof AiError ? error : null
  const goesToPanel = known && ['nokey', 'locked', 'auth', 'quota', 'model', 'cooling'].includes(known.kind)
  return (
    <div role="alert" className="mt-2 rounded-lg bg-orange-soft px-3 py-2 text-[15px] text-orange-deep">
      <p>{known?.message ?? (error instanceof Error ? error.message : 'Có lỗi khi gọi AI. Hãy thử lại.')}</p>
      {goesToPanel && (
        <button type="button" onClick={() => openPanel('api')} className="mt-1 h-9 font-semibold underline">
          {known.kind === 'nokey' ? 'Nhập key trong Quản lý API' : 'Mở Quản lý API'}
        </button>
      )}
    </div>
  )
}
