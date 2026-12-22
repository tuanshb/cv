const STYLE: Record<string, string> = {
  A: 'bg-[#dff5ea] text-[#14714a]',
  B: 'bg-[#fdf0d5] text-[#8a5f0e]',
  C: 'bg-[#ece5fd] text-[#6237c4]',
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
