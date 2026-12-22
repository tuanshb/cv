const STYLE: Record<string, string> = {
  A: 'bg-green-soft text-green-deep',
  B: 'bg-amber-soft text-amber-deep',
  C: 'bg-violet-soft text-violet-deep',
}

export function LevelBadge({ level, label, full }: { level: string; label: string; full?: boolean }) {
  return (
    <span
      title={label}
      className={`rounded-md px-1.5 text-xs leading-5 font-bold ${STYLE[level] ?? 'bg-tint text-soft'}`}
    >
      {full ? `${level} · ${label}` : level}
    </span>
  )
}
