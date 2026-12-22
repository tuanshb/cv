import { Star, Volume2 } from 'lucide-react'
import { canSpeak, speak } from '../lib/speech'
import { speakable } from '../lib/text'

const base = 'grid size-11 shrink-0 place-items-center rounded-full'

export function SpeakButton({ text, className = '' }: { text: string; className?: string }) {
  if (!canSpeak) return null
  return (
    <button
      type="button"
      aria-label={`Nghe ${text}`}
      onClick={() => speak(speakable(text))}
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
