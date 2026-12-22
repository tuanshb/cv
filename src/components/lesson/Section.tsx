import type { ReactNode } from 'react'

export const TONES = {
  yellow: 'bg-amber-soft text-amber-deep',
  blue: 'bg-blue-soft text-link',
  green: 'bg-green-soft text-green-deep',
  orange: 'bg-orange-soft text-orange-deep',
  violet: 'bg-violet-soft text-violet-deep',
}

export type Tone = keyof typeof TONES

interface Props {
  title: string
  tone: Tone
  /** Nút nằm cùng hàng với nhãn. */
  action?: ReactNode
  children: ReactNode
}

export function Section({ title, tone, action, children }: Props) {
  return (
    <section className="mt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={`rounded-lg px-2.5 py-1 text-sm font-bold ${TONES[tone]}`}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}
