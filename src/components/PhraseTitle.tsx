import { tokenize } from '../lib/forms'
import type { IpaToken } from '../lib/types'

/** Tên cụm, kèm IPA dưới từng từ khi có dữ liệu. */
export function PhraseTitle({ phrase, ipa }: { phrase: string; ipa?: IpaToken[] }) {
  if (!ipa) return phrase
  const words = phrase.split(' ')
  // ipaTokens chỉ gồm từ, còn tên cụm có thể có "/" đứng riêng.
  const isWord = words.map((w) => tokenize(w).length > 0)
  return (
    <span className="flex flex-wrap gap-x-2">
      {words.map((word, i) => {
        const token = isWord[i] ? ipa[isWord.slice(0, i).filter(Boolean).length] : undefined
        return (
          <span key={i} className="inline-flex flex-col">
            {word}
            {token && (
              <span lang="en-fonipa" className="text-sm leading-tight font-medium text-ipa">
                {token.ipa}
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
