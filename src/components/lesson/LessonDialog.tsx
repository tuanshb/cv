import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CollectionContext } from '../../hooks/useCollectionKind'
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

const guests = new WeakMap<Library, Map<number, PhraseEntry>>()

function guestIndex(library: Library) {
  let index = guests.get(library)
  if (!index) {
    index = indexOf(library.entries)
    guests.set(library, index)
  }
  return index
}

export function LessonDialog(props: Props) {
  const { collectionId, meta, entries, visits, stars } = props
  const { onToggleStar, onPush, onMove, onBack, onClose } = props
  const own = useMemo(() => indexOf(entries), [entries])
  const indexFor = (library?: Library) => (library ? guestIndex(library) : own)
  const [failed, setFailed] = useState(false)
  const top = visits.at(-1)
  useStudyTimer(collectionId, true)

  const find = (v: Visit | undefined): PhraseEntry | undefined => v && indexFor(v.library).get(v.id)

  const step = useCallback(
    (delta: 1 | -1) => {
      if (!top) return
      const id = top.ids[top.ids.indexOf(top.id) + delta]
      if (id !== undefined) onMove(id)
    },
    [top, onMove],
  )

  // Danh mục của bộ khác tải khi cần; tải xong mà người học đã sang bài khác thì thôi.
  const wanted = useRef(0)
  const topKey = top?.key
  useEffect(() => () => void wanted.current++, [topKey])

  const follow = async (id: number, collection?: string) => {
    if (!top) return
    const mine = ++wanted.current
    setFailed(false)
    let { library } = top
    if (collection === collectionId) library = undefined
    else if (collection !== undefined) {
      try {
        library = await loadLibrary(collection)
      } catch {
        if (mine === wanted.current) setFailed(true)
        return
      }
      if (mine !== wanted.current) return
    }
    const target = indexFor(library).get(id)
    if (!target) return
    // Cụm nằm ngoài danh sách đang lọc thì chuyển trước/sau theo toàn bộ danh mục.
    const same = library === top.library && top.ids.includes(target.id)
    onPush(target.id, same ? top.ids : (library?.entries ?? entries).map((e) => e.id), library)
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
          onFollow: (id: number, collection?: string) => void follow(id, collection),
          titleOf: (id: number) => indexFor(v.library).get(id)?.phrase ?? '',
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
          />
        )
      })}
      {failed && (
        <p
          role="alert"
          className="absolute inset-x-4 bottom-20 z-20 rounded-lg bg-orange-soft px-3 py-2 text-[15px] text-orange-deep"
        >
          Không mở được bài học này. Hãy kiểm tra kết nối mạng rồi thử lại.
        </p>
      )}
    </Modal>
  )
}
