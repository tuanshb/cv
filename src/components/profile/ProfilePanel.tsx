import { Settings, X } from 'lucide-react'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useCollectionKind } from '../../hooks/useCollectionKind'
import { useGrammarTopics } from '../../hooks/useGrammarTopics'
import { useLiveQuery } from '../../hooks/useLiveQuery'
import { TASK_LABELS, TASKS, TASKS_TO_LEARN } from '../../lib/grammar'
import { openPanel } from '../../lib/panels'
import { computeStats, type Rate } from '../../lib/progress'
import { readSetting, writeSetting } from '../../lib/settings'
import { clearProgress, exportProgress, importProgress, readProgress } from '../../lib/study'
import { formatNumber } from '../../lib/text'
import type { CollectionInfo, CollectionMeta, PhraseEntry } from '../../lib/types'
import { LevelBadge } from '../LevelBadge'
import { Modal } from '../Modal'
import { StorageNotice } from '../Notice'

interface Props {
  collection: CollectionInfo
  meta: CollectionMeta
  entries: PhraseEntry[]
  onReviewStarred: () => void
  /** Dữ liệu vừa thay đổi toàn bộ (nhập hoặc xoá), các màn khác cần đọc lại. */
  onReplaced: () => void
  onClose: () => void
}

const DAY = 86_400_000
const isNumber = (v: unknown): v is number => typeof v === 'number'
const percent = (r: Rate) => (r.tries > 0 ? `${Math.round((r.ok / r.tries) * 100)}%` : '–')

function Big({ value, label, note }: { value: ReactNode; label: string; note: string }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <p className="text-2xl font-extrabold text-heading tabular-nums">{value}</p>
      <p className="text-sm font-semibold">{label}</p>
      <p className="text-sm text-muted tabular-nums">{note}</p>
    </div>
  )
}

function Bar({ part, total }: { part: number; total: number }) {
  return (
    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-line">
      <span
        className="block h-full rounded-full bg-(--ipa-on)"
        style={{ width: `${total > 0 ? (part / total) * 100 : 0}%` }}
      />
    </span>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return <h3 className="mt-7 font-bold text-heading">{children}</h3>
}

/** Số chủ điểm ngữ pháp đã học ở từng cấp, hiện cả khi đang xem hai bộ từ vựng. */
function GrammarProgress({ now }: { now: number }) {
  const library = useGrammarTopics()
  const query = useCallback(() => readProgress('grammar'), [])
  const { data } = useLiveQuery(query)
  if (!library || !data) return null
  const { levels, learned, total } = computeStats(library.entries, data, now)
  return (
    <>
      <Heading>Tiến độ ngữ pháp</Heading>
      <p className="mt-1 text-sm text-muted tabular-nums">
        Đã học {learned} / {total} chủ điểm
      </p>
      <ul className="mt-2 space-y-3">
        {levels.map((l) => (
          <li key={l.id}>
            <div className="flex items-center justify-between text-sm">
              <LevelBadge level={l.id} label={library.meta.levels.find((x) => x.id === l.id)?.label ?? l.id} full />
              <span className="text-muted tabular-nums">
                {l.learned} / {l.total}
              </span>
            </div>
            <Bar part={l.learned} total={l.total} />
          </li>
        ))}
      </ul>
    </>
  )
}

function minutes(seconds: number): string {
  const m = Math.round(seconds / 60)
  if (seconds > 0 && m === 0) return 'dưới 1 phút'
  return m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ ${m % 60} phút`
}

const showDay = (day: string) => {
  const [y, m, d] = day.split('-')
  return `${d}/${m}/${y}`
}

const button = 'h-11 rounded-full border border-line px-5 text-sm font-semibold text-heading'

export function ProfilePanel({ collection, meta, entries, onReviewStarred, onReplaced, onClose }: Props) {
  const query = useCallback(() => readProgress(collection.id), [collection.id])
  const { data, failed } = useLiveQuery(query)
  const { words, grammar, unit, Unit } = useCollectionKind()
  const [now] = useState(Date.now)
  const [message, setMessage] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [savedAt, setSavedAt] = useState(() => readSetting('backupAt', 0, isNumber))
  const picker = useRef<HTMLInputElement>(null)
  const stats = data && computeStats(entries, data, now)

  const run = async (work: () => Promise<string>) => {
    try {
      setMessage(await work())
    } catch (e) {
      // Đóng bảng chia sẻ của điện thoại không phải lỗi.
      if (e instanceof DOMException && e.name === 'AbortError') return
      setMessage(
        e instanceof Error && !(e instanceof DOMException) ? e.message : 'Không thực hiện được. Hãy thử lại.',
      )
    }
  }
  const save = () =>
    void run(async () => {
      await exportProgress()
      writeSetting('backupAt', Date.now())
      setSavedAt(Date.now())
      return 'Đã tạo file sao lưu. Hãy giữ file ở iCloud Drive hoặc máy tính.'
    })
  const load = (file: File) =>
    void run(async () => {
      const added = await importProgress(await file.text())
      onReplaced()
      return `Đã gộp tiến độ từ file, thêm ${formatNumber(added)} lượt học.`
    })
  const clear = () =>
    void run(async () => {
      await clearProgress()
      setConfirm(false)
      onReplaced()
      return 'Đã xoá toàn bộ tiến độ trên máy này.'
    })

  const kinds = stats && [
    ...(grammar
      ? (['fill', 'rewrite', 'translate'] as const).map((type) => ({
          label: TASK_LABELS[type],
          rate: stats.grammar[type],
          text: percent(stats.grammar[type]),
        }))
      : words
      ? [{ label: 'Dịch câu', rate: stats.byKind.translate, text: percent(stats.byKind.translate) }]
      : [
          { label: 'Viết lại câu', rate: stats.byKind.rewrite, text: percent(stats.byKind.rewrite) },
          { label: 'Đặt câu mới', rate: stats.byKind.sentence, text: percent(stats.byKind.sentence) },
        ]),
    ...(grammar
      ? []
      : [{ label: 'Phát âm', rate: stats.byKind.pronunciation, text: percent(stats.byKind.pronunciation) }]),
    {
      label: 'Flashcard đã nhớ',
      rate: stats.byKind.flashcard,
      text: `${formatNumber(stats.byKind.flashcard.ok)} ${unit}`,
    },
  ]

  return (
    <Modal
      label="Trang cá nhân"
      onDismiss={onClose}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden md:m-auto md:h-[min(92dvh,60rem)] md:max-w-2xl md:rounded-2xl md:shadow-2xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 pt-[env(safe-area-inset-top)]">
          <h2 className="flex h-13 items-center gap-2 text-lg font-extrabold text-heading">
            Cá nhân <span className="text-sm font-semibold text-muted">{collection.name}</span>
          </h2>
          <button
            type="button"
            aria-label="Đóng trang cá nhân"
            onClick={onClose}
            className="-mr-2 grid size-11 place-items-center rounded-full"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
          {failed && <StorageNotice />}
          {!stats || !kinds ? (
            !failed && (
              <p role="status" className="py-12 text-center text-muted">
                Đang tính…
              </p>
            )
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <Big
                  value={formatNumber(stats.learned)}
                  label={`${Unit} đã học`}
                  note={`trên ${formatNumber(stats.total)} · đã mở ${formatNumber(stats.opened)}`}
                />
                <Big
                  value={stats.streak}
                  label="Ngày học liên tục"
                  note={stats.streak > 0 ? 'Giữ chuỗi nhé' : 'Bắt đầu hôm nay'}
                />
                <Big
                  value={percent(stats.practice)}
                  label="Câu làm đúng"
                  note={`${formatNumber(stats.practice.ok)} / ${formatNumber(stats.practice.tries)} lượt`}
                />
                {grammar ? (
                  <Big
                    value={formatNumber(stats.byKind.flashcard.ok)}
                    label="Flashcard đã nhớ"
                    note={`${formatNumber(stats.byKind.flashcard.tries)} lượt`}
                  />
                ) : (
                <Big
                  value={percent(stats.byKind.pronunciation)}
                  label="Phát âm đạt chuẩn"
                  note={`${formatNumber(stats.byKind.pronunciation.ok)} / ${formatNumber(stats.byKind.pronunciation.tries)} lượt`}
                />
                )}
              </div>
              <p className="mt-2 text-sm text-muted">
                Đã học là {unit} bạn đã nhớ ở Flashcard, hoặc làm xong{' '}
                {grammar
                  ? `đúng ${TASKS_TO_LEARN} trong ${TASKS} câu luyện tập`
                  : words
                    ? 'ba câu dịch của một nghĩa'
                    : 'một phần luyện tập của bài'}
                .
              </p>

              <Heading>Theo cấp độ</Heading>
              <ul className="mt-2 space-y-3">
                {stats.levels.map((l) => (
                  <li key={l.id}>
                    <div className="flex items-center justify-between text-sm">
                      <LevelBadge
                        level={l.id}
                        label={meta.levels.find((x) => x.id === l.id)?.label ?? l.id}
                        full
                      />
                      <span className="text-muted tabular-nums">
                        {formatNumber(l.learned)} / {formatNumber(l.total)}
                      </span>
                    </div>
                    <Bar part={l.learned} total={l.total} />
                  </li>
                ))}
              </ul>

              {!grammar && <GrammarProgress now={now} />}

              <Heading>Kết quả luyện tập</Heading>
              <ul className="mt-1 divide-y divide-line">
                {kinds.map((k) => (
                  <li key={k.label} className="flex items-baseline justify-between gap-3 py-2">
                    <span>{k.label}</span>
                    <span className="text-right tabular-nums">
                      <strong className="text-heading">{k.text}</strong>
                      <span className="ml-2 text-sm text-muted">{formatNumber(k.rate.tries)} lượt</span>
                    </span>
                  </li>
                ))}
              </ul>

              <Heading>{Unit} gắn sao</Heading>
              <div className="mt-2 flex items-center justify-between gap-3">
                <p>
                  {stats.starred > 0 ? `${formatNumber(stats.starred)} ${unit} cần ôn` : `Chưa gắn sao ${unit} nào.`}
                </p>
                {stats.starred > 0 && (
                  <button
                    type="button"
                    onClick={onReviewStarred}
                    className="h-11 rounded-full bg-navy px-5 text-sm font-semibold text-white"
                  >
                    Ôn bằng Flashcard
                  </button>
                )}
              </div>

              {stats.situations.length > 0 && (
                <>
                  <Heading>{grammar ? 'Nhóm' : 'Chủ đề'} học nhiều nhất</Heading>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {stats.situations.slice(0, 5).map((s) => (
                      <li
                        key={s.name}
                        className="rounded-full border border-chip-line bg-chip px-3 py-1 text-sm"
                      >
                        {s.name} <strong className="tabular-nums">{s.count}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <Heading>Hoạt động gần đây</Heading>
              {stats.days.length === 0 ? (
                <p className="mt-2 text-muted">Chưa có hoạt động nào.</p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {stats.days.slice(0, 7).map((d) => (
                    <li key={d.day} className="flex justify-between gap-3 py-2 tabular-nums">
                      <span>{showDay(d.day)}</span>
                      <span className="text-right text-muted">
                        {formatNumber(d.events)} lượt
                        {d.seconds > 0 && ` · ${minutes(d.seconds)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          <Heading>Sao lưu tiến độ</Heading>
          <p className="mt-1 text-[15px] text-soft">
            iPhone có thể xoá dữ liệu web khi lâu không mở. Hãy xuất file thỉnh thoảng, hoặc để chuyển sang
            máy khác. File không chứa key AI.
          </p>
          {stats && stats.days.length > 0 && now - savedAt > 14 * DAY && (
            <p className="mt-2 rounded-lg bg-hint px-3 py-2 text-[15px]">
              {savedAt > 0 ? 'Lần sao lưu gần nhất đã hơn hai tuần.' : 'Bạn chưa sao lưu lần nào.'}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={save} className={button}>
              Xuất tiến độ
            </button>
            <button type="button" onClick={() => picker.current?.click()} className={button}>
              Nhập tiến độ
            </button>
            <button
              type="button"
              onClick={() => (confirm ? clear() : setConfirm(true))}
              className={`${button} ${confirm ? 'border-orange-deep text-orange-deep' : ''}`}
            >
              {confirm ? 'Bấm lần nữa để xoá hết' : 'Xoá tiến độ'}
            </button>
            <input
              ref={picker}
              type="file"
              accept="application/json,.json"
              aria-label="Chọn file tiến độ"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) load(file)
              }}
            />
          </div>
          {confirm && (
            <p className="mt-2 text-sm text-orange-deep">
              Xoá sao, Flashcard, điểm và lịch sử của mọi bộ trên máy này. Không khôi phục được nếu chưa xuất
              file.
            </p>
          )}
          {message && (
            <p role="status" className="mt-2 text-[15px]">
              {message}
            </p>
          )}

          <button
            type="button"
            onClick={() => openPanel('settings')}
            className={`${button} mt-7 inline-flex items-center gap-2`}
          >
            <Settings className="size-5" aria-hidden="true" />
            Cài đặt giọng đọc
          </button>
        </div>
      </div>
    </Modal>
  )
}
