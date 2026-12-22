import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CollectionContext, useCollectionKind } from '../../hooks/useCollectionKind'
import type { Visit } from '../../hooks/useLessonStack'
import { useStars } from '../../hooks/useStars'
import { useStudyTimer } from '../../hooks/useStudyTimer'
import { loadLibrary, type Library } from '../../lib/data'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { Modal } from '../Modal'
import { LessonPage, type LessonPageProps } from './LessonPage'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  visits: Visit[]
  stars: ReadonlySet<number>
  onToggleStar: (id: number) => void
  onPush: (id: number, ids: number[], library?: Library) => void
  onMove: (id: number) => void
  onBack: () => void
  onClose: () => void
}

function indexOf(entries: PhraseEntry[]) {
  const map = new Map(entries.map((e) => [e.id, e]))
  for (const e of entries) for (const a of e.alias_ids) map.set(a, e)
  return map
}

/** Bài của bộ khác: tên gọi, sao và tiến độ theo bộ của bài đó. */
function GuestPage({ library, ...page }: { library: Library } & Omit<LessonPageProps, 'starred' | 'onToggleStar'>) {
  const { stars, toggle } = useStars(library.info.id)
  const { id } = page.entry
  return (
    <CollectionContext value={library.info}>
      <LessonPage {...page} starred={stars.has(id)} onToggleStar={() => toggle(id)} />
    </CollectionContext>
  )
}

const WORDS = 'vocab-5000'

export function LessonDialog(props: Props) {
  const { collectionId, meta, entries, visits, stars } = props
  const { onToggleStar, onPush, onMove, onBack, onClose } = props
  const { grammar } = useCollectionKind()
  const own = useMemo(() => indexOf(entries), [entries])
  const guests = useRef(new Map<Library, Map<number, PhraseEntry>>())
  const [failed, setFailed] = useState(false)
  const top = visits.at(-1)
  useStudyTimer(collectionId, true)

  const find = (v: Visit | undefined): PhraseEntry | undefined => {
    if (!v) return undefined
    return v.library ? v.library.entries.find((e) => e.id === v.id) : own.get(v.id)
  }

  const titleOf = useCallback((id: number) => own.get(id)?.phrase ?? '', [own])

  const step = useCallback(
    (delta: 1 | -1) => {
      if (!top) return
      const id = top.ids[top.ids.indexOf(top.id) + delta]
      if (id !== undefined) onMove(id)
    },
    [top, onMove],
  )

  const follow = useCallback(
    (id: number) => {
      if (!top) return
      const { library } = top
      let index = own
      if (library) {
        index = guests.current.get(library) ?? indexOf(library.entries)
        guests.current.set(library, index)
      }
      const target = index.get(id)
      if (!target) return
      // Cụm nằm ngoài danh sách đang lọc thì chuyển trước/sau theo toàn bộ danh mục.
      const all = library ? library.entries : entries
      onPush(target.id, top.ids.includes(target.id) ? top.ids : all.map((e) => e.id), library)
    },
    [own, entries, onPush, top],
  )

  // Danh mục từ vựng tải khi cần; tải xong mà người học đã sang bài khác thì thôi.
  const wanted = useRef(0)
  const topKey = top?.key
  useEffect(() => () => void wanted.current++, [topKey])
  const openWord = async (id: number) => {
    const mine = ++wanted.current
    setFailed(false)
    try {
      const library = await loadLibrary(WORDS)
      if (mine === wanted.current) onPush(id, library.entries.map((e) => e.id), library)
    } catch {
      setFailed(true)
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement ||
        document.querySelectorAll('dialog[open]').length > 1 ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [step])

  return (
    <Modal
      label="Bài học"
      onDismiss={onClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden md:m-auto md:h-[min(92dvh,60rem)] md:max-w-2xl md:rounded-2xl md:shadow-2xl"
    >
      {visits.map((v, i) => {
        const entry = find(v)
        if (!entry) return null
        const page = {
          collectionId: v.library?.info.id ?? collectionId,
          meta: v.library?.meta ?? meta,
          entry,
          from: find(visits[i - 1])?.phrase ?? null,
          active: i === visits.length - 1,
          position: v.ids.indexOf(v.id),
          total: v.ids.length,
          onStep: step,
          onFollow: follow,
          titleOf,
          onBack,
          onClose,
        }
        const key = `${v.key}:${v.id}`
        return v.library ? (
          <GuestPage key={key} library={v.library} {...page} />
        ) : (
          <LessonPage
            key={key}
            {...page}
            starred={stars.has(v.id)}
            onToggleStar={() => onToggleStar(v.id)}
            onWord={grammar ? (id) => void openWord(id) : undefined}
          />
        )
      })}
      {failed && (
        <p
          role="alert"
          className="absolute inset-x-4 bottom-20 z-20 rounded-lg bg-orange-soft px-3 py-2 text-[15px] text-orange-deep"
        >
          Không mở được bài từ vựng. Hãy kiểm tra kết nối mạng rồi thử lại.
        </p>
      )}
    </Modal>
  )
}
