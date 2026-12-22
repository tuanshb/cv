import { useMemo, useState } from 'react'
import { useCards } from '../../hooks/useCards'
import { useCollectionKind } from '../../hooks/useCollectionKind'
import { useSetting } from '../../hooks/useSetting'
import { useStudyTimer } from '../../hooks/useStudyTimer'
import type { FlashcardLevel } from '../../hooks/useFlashcardRoute'
import { hasLesson } from '../../lib/filter'
import { isFace, type Deck, type Face } from '../../lib/flashcards'
import { nextInterval } from '../../lib/srs'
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
  startStarred: boolean
  onStudy: () => void
  onBack: () => void
}

export function Flashcards(props: Props) {
  const { collectionId, meta, entries: all, stars, level, startStarred, onStudy, onBack } = props
  const { words, grammar } = useCollectionKind()
  const { cards, remembered, record, undo, reset, failed } = useCards(collectionId, words)
  // Chủ điểm chưa có bài thì mặt sau không có gì để ôn.
  const entries = useMemo(() => (grammar ? all.filter(hasLesson) : all), [all, grammar])
  const [chosenFace, setFace] = useSetting<Face>('cardFace', 'word', isFace)
  const face = words ? chosenFace : 'word'
  const [deck, setDeck] = useState<Deck>({ level: null, starred: startStarred, situation: null })
  useStudyTimer(collectionId, level === 2)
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
          deckLabel={`${levelLabel} · ${deck.situation ?? (grammar ? 'Mọi nhóm' : words ? 'Mọi chủ đề' : 'Mọi tình huống')}`}
          face={face}
          nextDays={(id) => (words ? nextInterval(cards.get(id)) : null)}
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
          cards={cards}
          face={face}
          onFace={setFace}
          onReset={reset}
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
