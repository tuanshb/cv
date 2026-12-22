/** Chữ có `**đoạn in đậm**`. */
export function Rich({ text }: { text: string }) {
  return text.split('**').map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-bold text-heading">
        {part}
      </strong>
    ) : (
      part
    ),
  )
}
