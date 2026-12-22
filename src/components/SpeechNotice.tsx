import { useEffect, useRef, useState } from 'react'
import { useSpeechState } from '../lib/speech'

const isApple =
  /iPhone|iPad/.test(navigator.userAgent) ||
  // iPad mới tự nhận là máy Mac.
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const isAndroid = /Android/.test(navigator.userAgent)

export const UNSUPPORTED = `Trình duyệt này không có giọng đọc. Hãy mở ứng dụng bằng ${
  isApple ? 'Safari' : 'Chrome'
}, không mở trong Zalo hay Facebook.`

export const NO_SOUND_TIP = isApple
  ? 'Không nghe thấy? Hãy tắt chế độ im lặng của iPhone và tăng âm lượng.'
  : isAndroid
    ? 'Không nghe thấy? Hãy tăng âm lượng nội dung nghe nhìn, rồi kiểm tra mục Chuyển văn bản sang giọng nói trong Cài đặt của máy đã có tiếng Anh chưa.'
    : 'Không nghe thấy? Hãy kiểm tra âm lượng và thẻ trình duyệt có bị tắt tiếng không.'

/** Báo khi bấm loa mà máy không đọc được. */
export function SpeechNotice() {
  const state = useSpeechState()
  const { status } = state
  const box = useRef<HTMLDivElement>(null)
  const message =
    status === 'unsupported' ? UNSUPPORTED : status === 'failed' ? `Máy chưa đọc được. ${NO_SOUND_TIP}` : null
  const [note, setNote] = useState<string | null>(null)
  // Trạng thái đổi liên tục khi đọc, nên giữ lời nhắc lại cho tới khi hết giờ hiển thị.
  if (state.note && state.note !== note) setNote(state.note)
  const shown = message ?? note

  // Bấm lại vẫn lỗi như cũ thì hiện lại thông báo; các thay đổi khác không cần vẽ lại.
  const repeat = message ? state : null

  // Popover nằm ở lớp trên cùng nên hiện được cả khi đang mở bài học hay Flashcard.
  useEffect(() => {
    const el = box.current
    if (!shown || !el?.showPopover) return
    el.showPopover()
    const timer = setTimeout(() => {
      el.hidePopover()
      setNote(null)
    }, 9000)
    return () => {
      clearTimeout(timer)
      if (el.matches(':popover-open')) el.hidePopover()
    }
  }, [shown, repeat])

  return (
    <div
      ref={box}
      popover="manual"
      role="alert"
      className="fixed inset-x-4 top-auto bottom-[calc(5rem+env(safe-area-inset-bottom))] mx-auto w-auto max-w-md rounded-xl bg-orange-soft px-4 py-3 text-[15px] text-orange-deep shadow-xl"
    >
      {shown}
    </div>
  )
}
