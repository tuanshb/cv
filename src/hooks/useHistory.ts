import { useCallback } from 'react'
import { studyHistory } from '../lib/study'
import { useLiveQuery } from './useLiveQuery'

/** Lịch sử làm bài của một cụm, cũ trước mới sau; tự cập nhật sau mỗi lần chấm. */
export function useHistory(collection: string, phraseId: number) {
  const query = useCallback(() => studyHistory(collection, phraseId), [collection, phraseId])
  return useLiveQuery(query).data
}
