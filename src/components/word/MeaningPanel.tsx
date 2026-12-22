import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import type { SenseImage, WordSense } from '../../lib/types'

/** Hình của nghĩa, hoặc ô giữ chỗ gọn khi chưa có hình hay không tải được. */
function Picture({ collectionId, image }: { collectionId: string; image: SenseImage }) {
  const [failed, setFailed] = useState(false)
  if (!image.src || failed)
    return (
      <div className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-muted sm:min-h-32 sm:w-44 sm:flex-col">
        <ImageOff className="size-5" aria-hidden="true" />
        {failed ? 'Không tải được hình' : 'Chưa có hình'}
      </div>
    )
  return (
    <img
      src={`${import.meta.env.BASE_URL}images/${collectionId}/${image.src}`}
      alt={image.alt}
      width={720}
      height={540}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="aspect-4/3 h-auto w-full rounded-xl bg-tint object-cover sm:w-[46%] sm:max-w-80"
    />
  )
}

/** Nghĩa đang học cùng hình minh hoạ của đúng nghĩa đó. */
export function MeaningPanel({ collectionId, sense, count }: { collectionId: string; sense: WordSense; count: number }) {
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-line bg-page p-3 sm:flex-row sm:items-stretch">
      <div className="min-w-0 flex-1 px-1 py-0.5">
        <p className="text-sm text-muted">
          {count > 1 && `Nghĩa ${sense.senseNo} · `}
          {sense.partOfSpeech}
        </p>
        <h3 className="mt-0.5 text-xl leading-snug font-extrabold text-heading">{sense.meaningVi}</h3>
        <p className="mt-1 text-sm text-muted">Sắc thái: {sense.register}</p>
      </div>
      <Picture collectionId={collectionId} image={sense.image} />
    </div>
  )
}
