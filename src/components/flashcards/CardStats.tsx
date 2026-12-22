import { RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CardRow } from '../../lib/db'
import { forecast, isDue } from '../../lib/srs'
import { formatNumber } from '../../lib/text'
import type { PhraseEntry } from '../../lib/types'

const WEEK = 7
/** Danh sách quản lý chỉ hiện từng đoạn, vì có thể tới hàng nghìn thẻ. */
const STEP = 20
/** Quên từ chừng này lần trở lên thì coi là hay quên. */
const OFTEN = 2

type Group = 'due' | 'weak' | 'known'
const GROUPS: { id: Group; label: string }[] = [
  { id: 'due', label: 'Đến hạn' },
  { id: 'weak', label: 'Hay quên' },
  { id: 'known', label: 'Đã nhớ' },
]

const dayLabel = (index: number, now: number) =>
  index === 0
    ? 'Hôm nay'
    : new Date(now + index * 86_400_000).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })

interface Props {
  /** Các từ của bộ thẻ đang chọn. */
  deck: PhraseEntry[]
  cards: ReadonlyMap<number, CardRow>
  now: number
  onReset: (id: number) => void
}

/** Tình trạng thẻ, dự báo ôn tuần tới và chỗ đặt lại từng thẻ. */
export function CardStats({ deck, cards, now, onReset }: Props) {
  const [group, setGroup] = useState<Group>('due')
  const [limit, setLimit] = useState(STEP)
  const studied = useMemo(
    () =>
      deck.flatMap((entry) => {
        const card = cards.get(entry.id)
        return card ? [{ entry, card }] : []
      }),
    [deck, cards],
  )
  if (studied.length === 0) return null

  const groups: Record<Group, typeof studied> = {
    due: studied.filter(({ card }) => isDue(card, now)),
    weak: studied
      .filter(({ card }) => card.misses >= OFTEN)
      .sort((a, b) => b.card.misses - a.card.misses),
    known: studied.filter(({ card }) => card.remembered),
  }
  const days = forecast(
    studied.map((s) => s.card),
    WEEK,
    now,
  )
  const most = Math.max(1, ...days)
  const totals = [
    { label: 'Đã nhớ', value: groups.known.length },
    { label: 'Đang học', value: studied.length - groups.known.length },
    { label: 'Chưa học', value: deck.length - studied.length },
  ]
  const list = groups[group]

  return (
    <>
      <h3 className="mt-6 font-bold text-heading">Tiến độ thẻ</h3>
      <dl className="mt-2 flex gap-2">
        {totals.map((t) => (
          <div key={t.label} className="flex flex-1 flex-col-reverse rounded-xl bg-tint px-3 py-2 text-center">
            <dt className="text-xs text-muted">{t.label}</dt>
            <dd className="text-xl font-extrabold text-heading tabular-nums">{formatNumber(t.value)}</dd>
          </div>
        ))}
      </dl>
      <h4 className="mt-4 text-sm font-semibold text-soft">Số thẻ cần ôn trong 7 ngày tới</h4>
      <ol className="mt-1 flex items-end gap-1.5">
        {days.map((n, i) => (
          <li key={i} className="flex-1 text-center text-xs text-muted tabular-nums">
            <span className="block font-semibold text-ink">{formatNumber(n)}</span>
            <span
              className={`mx-auto my-1 block rounded-sm ${n > 0 ? 'bg-(--ipa-on)' : 'bg-line'}`}
              style={{ height: `${Math.max(2, (n / most) * 48)}px` }}
            />
            {dayLabel(i, now)}
          </li>
        ))}
      </ol>

      <h3 className="mt-6 font-bold text-heading">Quản lý thẻ</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={group === g.id}
            onClick={() => {
              setGroup(g.id)
              setLimit(STEP)
            }}
            className={`h-10 rounded-full border px-3.5 text-sm ${
              group === g.id ? 'border-navy bg-navy font-semibold text-white' : 'border-line bg-surface'
            }`}
          >
            {g.label} {formatNumber(groups[g.id].length)}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="mt-3 text-[15px] text-muted">Không có thẻ nào ở nhóm này.</p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {list.slice(0, limit).map(({ entry, card }) => (
            <li key={entry.id} className="flex items-center gap-2 py-1.5">
              <div className="min-w-0 flex-1">
                <p lang="en" className="font-semibold text-heading">
                  {entry.phrase}
                </p>
                <p className="truncate text-sm text-muted">
                  {entry.meanings[0]}
                  {card.misses > 0 && ` · quên ${card.misses} lần`}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Đặt lại thẻ ${entry.phrase}`}
                onClick={() => onReset(entry.id)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-link"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Đặt lại
              </button>
            </li>
          ))}
        </ul>
      )}
      {list.length > limit && (
        <button
          type="button"
          onClick={() => setLimit(limit + STEP)}
          className="h-10 text-sm font-semibold text-link"
        >
          Xem thêm {formatNumber(Math.min(STEP, list.length - limit))} thẻ
        </button>
      )}
      <p className="mt-1 text-sm text-muted">Đặt lại đưa thẻ về như chưa học, lịch sử học vẫn giữ.</p>
    </>
  )
}
