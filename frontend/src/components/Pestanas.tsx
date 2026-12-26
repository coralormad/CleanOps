import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'

interface Opcion<T extends string> {
  id: T
  etiqueta: string
  icono?: LucideIcon
}

interface Props<T extends string> {
  opciones: readonly Opcion<T>[]
  activa: T
  onCambiar: (id: T) => void
  etiqueta?: string
}

// Pestañas de sección. En móvil se desplazan en horizontal en vez de partirse en dos líneas.
// Sin animación de cambio a propósito: se usan decenas de veces al día.
export function Pestanas<T extends string>({ opciones, activa, onCambiar, etiqueta = 'Secciones' }: Props<T>) {
  const listaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listaRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activa])

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = opciones.findIndex((o) => o.id === activa)
    const n = opciones.length
    const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key]
    if (destino === undefined) return
    e.preventDefault()
    onCambiar(opciones[destino].id)
    listaRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[destino]?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={listaRef}
      role="tablist"
      aria-label={etiqueta}
      onKeyDown={alTeclear}
      className="sin-barra flex gap-1 overflow-x-auto overscroll-x-contain border-b border-black/10 -mx-4 px-4 sm:mx-0 sm:px-0"
    >
      {opciones.map(({ id, etiqueta: texto, icono: Icono }) => {
        const activo = id === activa
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activo}
            tabIndex={activo ? 0 : -1}
            onClick={() => onCambiar(id)}
            className={`sin-pulso shrink-0 flex items-center gap-2 whitespace-nowrap px-3 sm:px-4 py-2.5 text-sm font-medium border-b-2 focus-visible:-outline-offset-2 ${
              activo ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {Icono && <Icono size={16} aria-hidden="true" />}
            {texto}
          </button>
        )
      })}
    </div>
  )
}
