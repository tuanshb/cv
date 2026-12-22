import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

/** Đọc IndexedDB và tự cập nhật khi dữ liệu đổi. `query` phải được giữ ổn định bằng useCallback. */
export function useLiveQuery<T>(query: () => Promise<T>): { data: T | undefined; failed: boolean } {
  const [state, setState] = useState<{ data: T | undefined; failed: boolean }>({
    data: undefined,
    failed: false,
  })
  useEffect(() => {
    const sub = liveQuery(query).subscribe({
      next: (data) => setState({ data, failed: false }),
      error: () => setState((s) => ({ ...s, failed: true })),
    })
    return () => sub.unsubscribe()
  }, [query])
  return state
}
