/** Horario en varias líneas: "9 a 13 h | 15 a 19 h con turno" → una línea por tramo. Sin "|" se muestra tal cual. */
export function WeekdayHours({ value, align = 'start' }: { value: string; align?: 'start' | 'end' }) {
  const parts = value.split('|').map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return <>{value}</>
  return (
    <span className={`inline-flex flex-col gap-1 ${align === 'end' ? 'items-end' : 'items-start'}`}>
      {parts.map((p) => <span key={p}>{p}</span>)}
    </span>
  )
}
