import { useEffect, useState } from 'react'
import { loadPicture } from '../../lib/pictures'
import type { GrammarLesson } from '../../lib/types'
import { Rich } from './Rich'

/** Khung hình đối chiếu của chủ điểm quan trọng. Chưa có hình hoặc không tải được thì chỉ hiện chữ. */
export function Figure({ collectionId, figure }: { collectionId: string; figure: NonNullable<GrammarLesson['figure']> }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let made: string | null = null
    let left = false
    loadPicture(collectionId, figure).then(
      (blob) => {
        if (left || !blob) return
        made = URL.createObjectURL(blob)
        setUrl(made)
      },
      () => undefined,
    )
    return () => {
      left = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [collectionId, figure])

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-line bg-page p-3 sm:flex-row">
      <div className="min-w-0 flex-1 space-y-2 px-1 py-0.5 text-[15px]">
        {figure.lines.map((line) => (
          <p key={line}>
            <Rich text={line} />
          </p>
        ))}
        <p className="text-sm text-muted">{figure.note}</p>
      </div>
      {url && (
        <img
          src={url}
          alt={figure.alt}
          width={720}
          height={540}
          className="aspect-4/3 h-auto w-full rounded-xl object-cover sm:w-[46%] sm:max-w-80 sm:self-start"
        />
      )}
    </div>
  )
}
