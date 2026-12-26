interface Props<T extends string> {
  opciones: readonly T[]
  activo: T
  onCambiar: (id: T) => void
  cuenta?: (id: T) => number
}

// Filtros por estado en forma de chips
export function Filtros<T extends string>({ opciones, activo, onCambiar, cuenta }: Props<T>) {
  return (
    <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={activo === o}
          onClick={() => onCambiar(o)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
            activo === o ? 'border-primary bg-primary text-white' : 'border-black/10 bg-white text-ink hover:border-black/25'
          }`}
        >
          <span className="inline-block first-letter:uppercase">{o}</span>
          {cuenta && <span className={`ml-1.5 tabular-nums ${activo === o ? 'text-white/80' : 'text-muted'}`}>{cuenta(o)}</span>}
        </button>
      ))}
    </div>
  )
}
