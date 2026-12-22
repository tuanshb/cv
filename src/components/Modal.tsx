import { useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  label: string
  className: string
  onDismiss: () => void
  children: ReactNode
}

/** Hộp thoại gốc của trình duyệt: tự giữ tiêu điểm và trả về nút đã bấm khi đóng. */
export function Modal({ label, className, onDismiss, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  // Layout effect vì close() cần chạy trước khi hộp thoại bị gỡ khỏi trang.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    const before = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = before
      el?.close()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onDismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss()
      }}
      className={`bg-surface text-ink backdrop:bg-black/50 ${className}`}
    >
      {children}
    </dialog>
  )
}
