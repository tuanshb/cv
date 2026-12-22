import { useState } from 'react'
import { useCards } from '../../hooks/useCards'
import type { FlashcardLevel } from '../../hooks/useFlashcardRoute'
import type { Deck } from '../../lib/flashcards'
import type { CollectionMeta, PhraseEntry } from '../../lib/types'
import { Modal } from '../Modal'
import { StorageNotice } from '../Notice'
import { DeckPicker } from './DeckPicker'
import { StudyScreen } from './StudyScreen'

interface Props {
  collectionId: string
  meta: CollectionMeta
  entries: PhraseEntry[]
  stars: ReadonlySet<number>
  level: FlashcardLevel
  onStudy: () => void
  onBack: () => void
}

export function Flashcards({ collectionId, meta, entries, stars, level, onStudy, onBack }: Props) {
  const { remembered, record, undo, failed } = useCards(collectionId)
  const [deck, setDeck] = useState<Deck>({ level: null, starred: false, situation: null })
  const [ids, setIds] = useState<number[]>([])
  const levelLabel = deck.starred
    ? 'Đã gắn sao'
    : (meta.levels.find((l) => l.id === deck.level)?.label ?? 'Mọi cấp')

  return (
    <Modal
      label="Flashcard"
      onDismiss={onBack}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden"
    >
      {failed && <StorageNotice />}
      {level === 2 ? (
        <StudyScreen
          collectionId={collectionId}
          meta={meta}
          entries={entries}
          ids={ids}
          deckLabel={`${levelLabel} · ${deck.situation ?? 'Mọi tình huống'}`}
          onRecord={record}
          onUndo={undo}
          onBack={onBack}
        />
      ) : (
        <DeckPicker
          meta={meta}
          entries={entries}
          stars={stars}
          remembered={remembered}
          deck={deck}
          onDeck={setDeck}
          onStart={(round) => {
            setIds(round)
            onStudy()
          }}
          onClose={onBack}
        />
      )}
    </Modal>
  )
}
