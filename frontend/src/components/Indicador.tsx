import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { Skeleton } from './Skeleton'

interface Props {
  etiqueta: string
  valor: ReactNode
  icono: LucideIcon
  cargando?: boolean
  /** Resalta la cifra porque hay algo por resolver */
  atencion?: boolean
  detalle?: string
  enlace?: string
  /** En móvil, una sola fila (cifra a la derecha) en vez de tarjeta */
  filaEnMovil?: boolean
}

// Cifra destacada. El esqueleto ocupa lo mismo que el dato, para que nada salte al cargar.
export function Indicador({ etiqueta, valor, icono: Icono, cargando, atencion, detalle, enlace, filaEnMovil }: Props) {
  const contenido = (
    <div className={filaEnMovil ? 'max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-center max-sm:gap-x-4' : undefined}>
      <div className={`flex items-start justify-between gap-2 ${filaEnMovil ? 'max-sm:flex-row-reverse max-sm:justify-end max-sm:items-center max-sm:gap-3 max-sm:row-span-2' : ''}`}>
        <p className="text-sm text-muted">{etiqueta}</p>
        <span className={`shrink-0 w-8 h-8 rounded-lg grid place-items-center ${atencion ? 'bg-warning-bg text-warning' : 'bg-primary/10 text-primary'}`}>
          <Icono size={16} aria-hidden="true" />
        </span>
      </div>
      <div className={`font-display font-extrabold text-3xl leading-9 text-ink tabular-nums ${filaEnMovil ? 'max-sm:row-span-2 max-sm:text-2xl' : 'mt-1'} sm:mt-1`}>
        {cargando ? <Skeleton className="h-9 w-14" /> : valor}
      </div>
      {(detalle || enlace) && (
        <p className={`text-xs text-muted mt-1 flex items-center gap-1 ${filaEnMovil ? 'max-sm:sr-only' : ''}`}>
          {detalle}
          {enlace && <ArrowRight size={12} aria-hidden="true" className="shrink-0" />}
        </p>
      )}
    </div>
  )
  const clase = 'glass rounded-2xl p-4 sm:p-5 block min-w-0'

  if (!enlace) return <div className={clase}>{contenido}</div>
  return <Link to={enlace} className={clase + ' pulsable hover:border-primary/30'}>{contenido}</Link>
}
