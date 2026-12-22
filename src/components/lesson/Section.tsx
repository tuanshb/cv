import type { ReactNode } from 'react'

const TONES = {
  yellow: 'bg-amber-soft text-amber-deep',
  blue: 'bg-blue-soft text-link',
  green: 'bg-green-soft text-green-deep',
  orange: 'bg-orange-soft text-orange-deep',
}

interface Props {
  title: string
  tone: keyof typeof TONES
  /** Nút nằm cùng hàng với nhãn. */
  action?: ReactNode
  children: ReactNode
}

export function Section({ title, tone, action, children }: Props) {
  return (
    <section className="mt-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={`rounded-lg px-2.5 py-1 text-sm font-bold ${TONES[tone]}`}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}
