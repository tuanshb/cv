import { useCallback, useEffect, useState } from 'react'
import { Header } from './components/Header'
import { SettingsDialog } from './components/SettingsDialog'
import { SpeechNotice } from './components/SpeechNotice'
import { useFlashcardRoute } from './hooks/useFlashcardRoute'
import { useSetting } from './hooks/useSetting'
import { loadCollection, loadCollections } from './lib/data'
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
  const [settings, setSettings] = useState(false)
  const flashcards = useFlashcardRoute()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    load(collectionId)
      .then((d) => {
        if (active) setData(d)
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
    <div className="min-h-dvh pb-[env(safe-area-inset-bottom)]">
      <Header
        collections={data?.collections ?? []}
        current={data?.current ?? null}
        onSelect={setCollectionId}
        showIpa={showIpa}
        onToggleIpa={() => setShowIpa(!showIpa)}
        onFlashcards={() => flashcards.enter(1)}
        onSettings={() => setSettings(true)}
      />
      {data ? (
        <Workspace
          key={data.current.id}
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
            <p role="status">Đang tải danh sách cụm từ…</p>
          )}
        </main>
      )}
      <SpeechNotice />
      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </div>
  )
}
