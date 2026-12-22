import { useMemo, type ReactNode } from 'react'
import { ownForms } from '../../lib/segments'
import type { Lesson, WordLesson } from '../../lib/types'
import { WordBody } from '../word/WordBody'
import { LessonContext } from './context'
import { LessonBody } from './LessonBody'

export type AnyLesson = Lesson | WordLesson

interface Props {
  collectionId: string
  lesson: AnyLesson
  /** Mở bài khác từ liên kết. Bỏ trống thì không có liên kết, dùng cho mặt sau Flashcard. */
  onFollow?: (id: number) => void
  /** Bỏ trống thì không có phần luyện tập. */
  practice?: { pronunciation: ReactNode }
}

const NO_LINKS: AnyLesson['links'] = []
const nowhere = () => undefined

/** Nội dung bài học, theo kiểu của bộ: cụm từ hay từ đơn. */
export function LessonContent({ collectionId, lesson, onFollow, practice }: Props) {
  const context = useMemo(
    () => ({
      links: onFollow ? lesson.links : NO_LINKS,
      own: 'senses' in lesson ? [] : ownForms(lesson.phrase, lesson.forms.variants),
      onFollow: onFollow ?? nowhere,
    }),
    [lesson, onFollow],
  )
  return (
    <LessonContext value={context}>
      {'senses' in lesson ? (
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
