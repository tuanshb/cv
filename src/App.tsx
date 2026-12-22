import { useCallback, useEffect, useState } from 'react'
import { ApiPanel } from './components/ai/ApiPanel'
import { Header } from './components/Header'
import { ProfilePanel } from './components/profile/ProfilePanel'
import { SettingsDialog } from './components/SettingsDialog'
import { SpeechNotice } from './components/SpeechNotice'
import { CollectionContext } from './hooks/useCollectionKind'
import { useFlashcardRoute } from './hooks/useFlashcardRoute'
import { useSetting } from './hooks/useSetting'
import { setLibrary } from './lib/clips'
import { loadCollection, loadCollections } from './lib/data'
import { closePanel, openPanel, usePanels } from './lib/panels'
import type { CollectionInfo, CollectionMeta, PhraseEntry } from './lib/types'
import { Workspace } from './pages/Workspace'

interface Loaded {
  collections: CollectionInfo[]
  current: CollectionInfo
  meta: CollectionMeta
  entries: PhraseEntry[]
}

const isString = (v: unknown): v is string => typeof v === 'string'
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'

async function load(collectionId: string): Promise<Loaded> {
  const collections = await loadCollections()
  const ready = collections.filter((c) => c.status === 'ready')
  const current = ready.find((c) => c.id === collectionId) ?? ready[0]
  if (!current) throw new Error('Chưa có bộ từ vựng nào')
  return { collections, current, ...(await loadCollection(current.id)) }
}

export function App() {
  const [collectionId, setCollectionId] = useSetting('collection', 'everyday-american', isString)
  const [showIpa, setShowIpa] = useSetting('showIpa', false, isBoolean)
  const panels = usePanels()
  /** Tăng lên để các màn đọc lại dữ liệu học sau khi nhập hoặc xoá tiến độ. */
  const [generation, setGeneration] = useState(0)
  const flashcards = useFlashcardRoute()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    load(collectionId)
      .then((d) => {
        if (!active) return
        setLibrary(d.current.id, d.meta.audio)
        setData(d)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [collectionId, attempt])

  const retry = useCallback(() => {
    setFailed(false)
    setAttempt((n) => n + 1)
  }, [])

  return (
    <CollectionContext value={data?.current ?? null}>
      <div className="min-h-dvh pb-[env(safe-area-inset-bottom)]">
        <Header
          collections={data?.collections ?? []}
          current={data?.current ?? null}
          onSelect={setCollectionId}
          showIpa={showIpa}
          onToggleIpa={() => setShowIpa(!showIpa)}
          onFlashcards={() => flashcards.enter(1)}
          onPanel={openPanel}
        />
        {data ? (
          <Workspace
            key={`${data.current.id}:${generation}`}
            collectionId={data.current.id}
            meta={data.meta}
            entries={data.entries}
            showIpa={showIpa}
            flashcards={flashcards}
          />
        ) : (
          <main className="px-4 py-20 text-center text-muted">
            {failed ? (
              <>
                <p>Không tải được dữ liệu. Hãy kiểm tra kết nối mạng.</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-4 h-11 rounded-full bg-navy px-6 font-semibold text-white"
                >
                  Thử lại
                </button>
              </>
            ) : (
              <p role="status">Đang tải danh sách…</p>
            )}
          </main>
        )}
        <SpeechNotice />
        {panels.map((panel) => {
          const close = () => closePanel()
          if (panel === 'settings') return <SettingsDialog key={panel} onClose={close} />
          if (panel === 'api') return <ApiPanel key={panel} onClose={close} />
          return (
            data && (
              <ProfilePanel
                key={panel}
                collection={data.current}
                meta={data.meta}
                entries={data.entries}
                onReviewStarred={() => closePanel(true, () => flashcards.enter(1, true))}
                onReplaced={() => setGeneration((n) => n + 1)}
                onClose={close}
              />
            )
          )
        })}
      </div>
    </CollectionContext>
  )
}
