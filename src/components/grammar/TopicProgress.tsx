import { useCallback } from 'react'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { TASKS } from '../../lib/grammar'
import { DONE_SCORE } from '../../lib/progress'
import { readProgress } from '../../lib/study'

/** Số câu luyện đã làm đúng của một chủ điểm. */
export function TopicProgress({ collectionId, id }: { collectionId: string; id: number }) {
  const query = useCallback(() => readProgress(collectionId), [collectionId])
  const { data } = useLiveQuery(query)
  if (!data) return null
  const done = new Set(
    data.events
      .filter((e) => e.phraseId === id && e.kind === 'grammar' && (e.ok || (e.score ?? 0) >= DONE_SCORE))
      .map((e) => e.item),
  ).size
  return (
    <div className="mt-5">
      <p className="text-sm text-muted tabular-nums">
        Tiến độ chủ điểm này: luyện tập {done}/{TASKS} câu đúng
      </p>
      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-(--ipa-on)" style={{ width: `${(done / TASKS) * 100}%` }} />
      </span>
    </div>
  )
}
