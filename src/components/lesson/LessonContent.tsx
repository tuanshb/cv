import { useMemo, type ReactNode } from 'react'
import { ownForms } from '../../lib/segments'
import type { GrammarLesson, Lesson, WordLesson } from '../../lib/types'
import { GrammarBody } from '../grammar/GrammarBody'
import { WordBody } from '../word/WordBody'
import { LessonContext } from './context'
import { LessonBody } from './LessonBody'

export type AnyLesson = Lesson | WordLesson | GrammarLesson

interface Props {
  collectionId: string
  lesson: AnyLesson
  /** Mở bài khác từ liên kết. Bỏ trống thì không có liên kết, dùng cho mặt sau Flashcard. */
  onFollow?: (id: number) => void
  /** Mở bài từ vựng của bộ từ đơn. */
  onWord?: (id: number) => void
  titleOf?: (id: number) => string
  /** Tên tiếng Anh của chủ điểm ngữ pháp. */
  topic?: string
  /** Bỏ trống thì không có phần luyện tập. */
  practice?: { pronunciation: ReactNode }
}

const NO_LINKS: Lesson['links'] = []
const nowhere = () => undefined

/** Nội dung bài học, theo kiểu của bộ: cụm từ, từ đơn hay ngữ pháp. */
export function LessonContent({ collectionId, lesson, onFollow, onWord, titleOf, topic = '', practice }: Props) {
  const context = useMemo(
    () => ({
      links: onFollow && 'links' in lesson ? lesson.links : NO_LINKS,
      own: 'dialogues' in lesson ? ownForms(lesson.phrase, lesson.forms.variants) : [],
      onFollow: onFollow ?? nowhere,
      onWord,
      titleOf,
    }),
    [lesson, onFollow, onWord, titleOf],
  )
  return (
    <LessonContext value={context}>
      {'sections' in lesson ? (
        <GrammarBody collectionId={collectionId} topic={topic} lesson={lesson} practice={practice !== undefined} />
      ) : 'senses' in lesson ? (
        <WordBody collectionId={collectionId} lesson={lesson} practice={practice !== undefined} />
      ) : (
        <LessonBody
          lesson={lesson}
          collectionId={practice && collectionId}
          pronunciationPractice={practice?.pronunciation}
        />
      )}
    </LessonContext>
  )
}
