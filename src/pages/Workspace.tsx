import { Flashcards } from '../components/flashcards/Flashcards'
import { StorageNotice } from '../components/Notice'
import type { useFlashcardRoute } from '../hooks/useFlashcardRoute'
import { useStars } from '../hooks/useStars'
import type { CollectionMeta, PhraseEntry } from '../lib/types'
import { ListPage } from './ListPage'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  showIpa: boolean
  flashcards: ReturnType<typeof useFlashcardRoute>
}

/** Mọi màn hình của một bộ từ vựng, dùng chung sao và tiến độ của bộ đó. */
export function Workspace({ collectionId, meta, entries, showIpa, flashcards }: Props) {
  const { stars, toggle, failed } = useStars(collectionId)
  return (
    <>
      {failed && (
        <div className="mx-auto max-w-5xl px-4 pt-3">
          <StorageNotice />
        </div>
      )}
      <ListPage
        collectionId={collectionId}
        meta={meta}
        entries={entries}
        showIpa={showIpa}
        stars={stars}
        onToggleStar={toggle}
      />
      {flashcards.level > 0 && (
        <Flashcards
          collectionId={collectionId}
          meta={meta}
          entries={entries}
          stars={stars}
          level={flashcards.level}
          startStarred={flashcards.starred}
          onStudy={() => flashcards.enter(2)}
          onBack={flashcards.back}
        />
      )}
    </>
  )
}
