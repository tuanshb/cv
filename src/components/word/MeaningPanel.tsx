import { ImageOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { loadPicture } from '../../lib/pictures'
import type { SenseImage, WordSense } from '../../lib/types'

const frame = 'aspect-4/3 w-full rounded-xl bg-tint sm:w-[46%] sm:max-w-80 sm:self-start'

/** Hình của nghĩa. Chưa có hình thì không hiện gì. */
function Picture({ collectionId, image, alt }: { collectionId: string; image: SenseImage; alt: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let made: string | null = null
    let left = false
    loadPicture(collectionId, image).then(
      (blob) => {
        if (left || !blob) return
        made = URL.createObjectURL(blob)
        setUrl(made)
      },
      () => !left && setFailed(true),
    )
    return () => {
      left = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [collectionId, image])

  if (!image.src) return null
  if (failed)
    return (
      <div className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-muted sm:min-h-32 sm:w-44 sm:flex-col">
        <ImageOff className="size-5" aria-hidden="true" />
        Không tải được hình
      </div>
    )
  // Giữ sẵn chỗ trong lúc tải để các tab bên dưới không bị đẩy xuống.
  if (!url) return <div className={frame} />
  return (
    <img src={url} alt={alt} width={720} height={540} onError={() => setFailed(true)} className={`${frame} object-cover`} />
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
      <Picture collectionId={collectionId} image={sense.image} alt={`Hình minh hoạ: ${sense.meaningVi}`} />
    </div>
  )
}
