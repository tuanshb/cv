import { Star, Volume2 } from 'lucide-react'
import { useContext } from 'react'
import { speak } from '../lib/speech'
import { speakable } from '../lib/text'
import { LessonIdContext } from './LessonIdContext'

const base = 'grid size-11 shrink-0 place-items-center rounded-full'

interface SpeakProps {
  text: string
  /** Tên nút, khi không nên đọc ra chữ sẽ nghe. */
  label?: string
  className?: string
}

export function SpeakButton({ text, label, className = '' }: SpeakProps) {
  const lessonId = useContext(LessonIdContext)
  return (
    <button
      type="button"
      aria-label={label ?? `Nghe ${text}`}
      onClick={() => void speak(speakable(text), lessonId)}
      className={`${base} text-link ${className}`}
    >
      <Volume2 className="size-5" aria-hidden="true" />
    </button>
  )
}

interface StarProps {
  phrase: string
  starred: boolean
  onToggle: () => void
  className?: string
}

export function StarButton({ phrase, starred, onToggle, className = '' }: StarProps) {
  return (
    <button
      type="button"
      aria-pressed={starred}
      aria-label={`Gắn sao ${phrase}`}
      onClick={onToggle}
      className={`${base} ${starred ? 'text-star' : 'text-muted'} ${className}`}
    >
      <Star className={`size-5 ${starred ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  )
}
