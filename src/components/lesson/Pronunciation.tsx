import { Mic, Play, Sparkles, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useHistory } from '../../hooks/useHistory'
import {
  parsePronunciation,
  PASS,
  PRONUNCIATION_SCHEMA,
  PRONUNCIATION_SYSTEM,
  pronunciationLabel,
  pronunciationPrompt,
  type PronunciationGrade,
} from '../../lib/ai/grade'
import { askAi, canSendAudio } from '../../lib/ai/keys'
import { hearsAudio } from '../../lib/ai/providers'
import { AiError } from '../../lib/ai/types'
import { canRecord, startRecording, toWavBase64, type Recording } from '../../lib/recorder'
import { stopSpeaking } from '../../lib/speech'
import { recordStudy } from '../../lib/study'
import type { IpaToken } from '../../lib/types'
import { AiMessage } from '../ai/AiMessage'

const LIMIT = 15_000

const TONE = {
  Đạt: 'bg-green-soft text-green-deep',
  Khá: 'bg-amber-soft text-amber-deep',
  'Cần luyện': 'bg-orange-soft text-orange-deep',
}

const pill =
  'inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-3.5 text-sm font-semibold text-heading disabled:opacity-40'

function micError(e: unknown): Error {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError')
    return new Error('Chưa được phép dùng micro. Hãy cho phép micro cho trang này trong cài đặt trình duyệt.')
  if (name === 'NotFoundError') return new Error('Không tìm thấy micro trên máy này.')
  return new Error('Không ghi âm được. Hãy thử lại.')
}

interface Props {
  collectionId: string
  phraseId: number
  phrase: string
  ipa: IpaToken[] | undefined
}

/** Ghi âm, nghe lại và nhờ AI chấm phát âm của cụm. */
export function Pronunciation({ collectionId, phraseId, phrase, ipa }: Props) {
  const [phase, setPhase] = useState<'idle' | 'starting' | 'recording' | 'grading'>('idle')
  const [recording, setRecording] = useState<(Recording & { url: string }) | null>(null)
  const [grade, setGrade] = useState<PronunciationGrade | null>(null)
  const [error, setError] = useState<unknown>(null)
  const session = useRef<Awaited<ReturnType<typeof startRecording>> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const alive = useRef(true)
  const playback = useRef<HTMLAudioElement>(null)
  const history = useHistory(collectionId, phraseId)?.filter((e) => e.kind === 'pronunciation') ?? []
  const last = history.at(-1)

  const finish = useCallback(async () => {
    clearTimeout(timer.current)
    const now = session.current
    session.current = null
    if (!now) return
    const done = await now.stop()
    if (!alive.current) return
    setRecording({ ...done, url: URL.createObjectURL(done.blob) })
    setPhase('idle')
  }, [])

  // Rời bài khi đang ghi thì phải tắt micro.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      void finish()
    }
  }, [finish])
  const url = recording?.url
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url])

  const start = async () => {
    if (phase !== 'idle') return
    stopSpeaking()
    playback.current?.pause()
    setError(null)
    setGrade(null)
    setPhase('starting')
    try {
      const started = await startRecording(!canSendAudio())
      session.current = started
      if (!alive.current) return void finish()
      setPhase('recording')
      timer.current = setTimeout(() => void finish(), LIMIT)
    } catch (e) {
      setError(micError(e))
      setPhase('idle')
    }
  }

  const check = async () => {
    if (phase !== 'idle' || !recording) return
    setPhase('grading')
    setError(null)
    setGrade(null)
    const { heard } = recording
    const sounds = ipa?.map((t) => t.ipa).join(' ') ?? null
    try {
      const wav = canSendAudio() ? await toWavBase64(recording.blob) : null
      const common = { system: PRONUNCIATION_SYSTEM, schema: PRONUNCIATION_SCHEMA }
      const result = await askAi(
        'pronounce',
        (key) => {
          if (wav !== null && hearsAudio(key.provider))
            return { ...common, prompt: pronunciationPrompt(phrase, sounds, null), wav }
          return heard ? { ...common, prompt: pronunciationPrompt(phrase, sounds, heard) } : null
        },
        parsePronunciation,
      )
      setGrade(result)
      await recordStudy({
        collection: collectionId,
        phraseId,
        kind: 'pronunciation',
        ok: result.score >= PASS,
        score: result.score,
      })
    } catch (e) {
      const noAudio = e instanceof AiError && e.kind === 'nokey' && !canSendAudio()
      setError(
        noAudio
          ? new AiError(
              'nokey',
              'Chưa chấm được: cần key Gemini hoặc OpenAI để AI nghe bản ghi, vì trình duyệt không nhận dạng được chữ. Bạn vẫn có thể tự nghe lại và so với giọng mẫu.',
            )
          : e,
      )
    }
    setPhase('idle')
  }

  if (!canRecord())
    return (
      <p className="mt-3 text-sm text-muted">
        Trình duyệt này không ghi âm được, nên chưa luyện phát âm được ở đây.
      </p>
    )

  const label = grade && pronunciationLabel(grade.score)
  return (
    <section aria-label="Luyện phát âm" className="mt-3 rounded-xl border border-line px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={phase === 'starting' || phase === 'grading'}
          onClick={() => void (phase === 'recording' ? finish() : start())}
          className={`${pill} ${phase === 'recording' ? 'border-number! bg-number text-white!' : ''}`}
        >
          {phase === 'recording' ? (
            <Square className="size-4 fill-current" aria-hidden="true" />
          ) : (
            <Mic className="size-4" aria-hidden="true" />
          )}
          {phase === 'recording' ? 'Dừng ghi' : recording ? 'Ghi lại' : 'Ghi âm'}
        </button>
        {recording && phase !== 'recording' && (
          <>
            <button
              type="button"
              onClick={() => {
                stopSpeaking()
                const el = playback.current
                if (!el) return
                el.currentTime = 0
                el.play().catch(() => setError(new Error('Không phát lại được bản ghi.')))
              }}
              className={pill}
            >
              <Play className="size-4" aria-hidden="true" />
              Nghe lại
            </button>
            <button type="button" disabled={phase !== 'idle'} onClick={() => void check()} className={pill}>
              <Sparkles className="size-4" aria-hidden="true" />
              {phase === 'grading' ? 'Đang chấm…' : 'AI chấm'}
            </button>
            <audio ref={playback} src={recording.url} preload="auto" />
          </>
        )}
        {phase === 'idle' && !recording && (
          <span className="text-sm text-muted">Nghe mẫu, rồi ghi âm giọng bạn</span>
        )}
        {phase === 'recording' && (
          <span role="status" className="text-sm text-muted">
            Đang ghi…
          </span>
        )}
      </div>
      {error !== null && <AiMessage error={error} />}
      {grade && label && (
        <div role="status" className="mt-2.5 text-[15px]">
          <p className="flex items-center gap-2">
            <span className={`rounded-md px-2 text-sm leading-6 font-bold ${TONE[label]}`}>{label}</span>
            <strong className="tabular-nums">{grade.score}/100</strong>
          </p>
          {grade.transcript && (
            <p className="mt-1">
              <span className="text-muted">AI nghe thấy: </span>
              <span lang="en">{grade.transcript}</span>
            </p>
          )}
          <p className="mt-1">{grade.explanation}</p>
          {grade.issues.length > 0 && (
            <ul className="mt-1.5 space-y-1.5">
              {grade.issues.map((x, i) => (
                <li key={i} className="rounded-lg bg-hint px-3 py-1.5">
                  <strong lang="en">{x.word}</strong>: {x.problem} {x.tip}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {last && (
        <p className="mt-2 text-sm text-muted tabular-nums">
          Đã chấm {history.length} lần · gần nhất {last.score ?? 0} · cao nhất{' '}
          {Math.max(...history.map((e) => e.score ?? 0))}
        </p>
      )}
    </section>
  )
}
