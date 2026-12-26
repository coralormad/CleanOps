import { useEffect, useRef, useState } from 'react'
import { Bell, ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useNotificaciones } from '../hooks/useNotificaciones'
import { formatearFechaHora } from '../lib/formato'
import type { Rol } from '../hooks/useAuth'

type Filtro = 'todas' | 'reposicion'

const esDeReposicion = (enlace: string | null) => !!enlace && enlace.includes('reposicion')

interface Props {
  empleadaId: string | undefined
  rol: Rol | undefined
}

export function NotificationBell({ empleadaId, rol }: Props) {
  const { notificaciones, cargando, noLeidas, marcarLeida, marcarTodasLeidas } = useNotificaciones(empleadaId, rol)
  const [abierto, setAbierto] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const navigate = useNavigate()
  const contenedorRef = useRef<HTMLDivElement>(null)
  const botonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!abierto) return
    const alPulsarFuera = (e: PointerEvent) => {
      if (!contenedorRef.current?.contains(e.target as Node)) setAbierto(false)
    }
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAbierto(false)
      botonRef.current?.focus()
    }
    document.addEventListener('pointerdown', alPulsarFuera)
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.removeEventListener('pointerdown', alPulsarFuera)
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierto])

  const visibles = filtro === 'reposicion' ? notificaciones.filter((n) => esDeReposicion(n.enlace)) : notificaciones
  const noLeidasVisibles = visibles.filter((n) => !n.leida)
  const noLeidasReposicion = notificaciones.filter((n) => !n.leida && esDeReposicion(n.enlace)).length

  // Con el filtro de reposición solo se marcan las que se están viendo
  const marcarVisiblesLeidas = () => {
    if (filtro === 'todas') return marcarTodasLeidas()
    noLeidasVisibles.forEach((n) => marcarLeida(n.id))
  }

  const alPulsar = (id: string, leida: boolean, enlace: string | null) => {
    if (!leida) marcarLeida(id)
    if (enlace) {
      setAbierto(false)
      navigate(enlace)
    }
  }

  return (
    <div ref={contenedorRef} className="sm:relative">
      <button
        ref={botonRef}
        onClick={() => setAbierto((v) => !v)}
        className="relative w-11 h-11 grid place-items-center rounded-full text-muted hover:text-ink hover:bg-black/5"
        aria-label={noLeidas > 0 ? `Notificaciones, ${noLeidas} sin leer` : 'Notificaciones'}
        aria-expanded={abierto}
      >
        <Bell size={20} />
        {noLeidas > 0 && (
          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-danger text-white text-[10px] font-semibold tabular-nums rounded-full flex items-center justify-center">
            {noLeidas > 9 ? '9+' : noLeidas}
          </span>
        )}
      </button>

      {abierto && (
          <div className="desplegable origin-top-right absolute top-full mt-2 inset-x-3 sm:left-auto sm:right-0 sm:w-96 bg-[#fff] border border-black/10 rounded-2xl shadow-xl z-50 max-h-[min(28rem,70dvh)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between px-4 py-3 border-b border-black/5">
              <span className="font-display font-bold text-sm text-ink">Notificaciones</span>
              {noLeidasVisibles.length > 0 && (
                <button onClick={marcarVisiblesLeidas} className="text-xs text-primary font-medium">
                  Marcar todas leídas
                </button>
              )}
            </div>

            <div className="flex gap-2 px-4 py-2 border-b border-black/5">
              {([['todas', 'Todas'], ['reposicion', 'Reposición']] as const).map(([id, etiqueta]) => (
                <button
                  key={id}
                  onClick={() => setFiltro(id)}
                  aria-pressed={filtro === id}
                  className={`text-xs px-3 py-1 rounded-full font-medium ${filtro === id ? 'bg-primary text-white' : 'bg-black/5 text-ink'}`}
                >
                  {etiqueta}{id === 'reposicion' && noLeidasReposicion > 0 ? ` (${noLeidasReposicion})` : ''}
                </button>
              ))}
            </div>

            {cargando && <p className="text-sm text-muted p-4">Cargando...</p>}
            {!cargando && visibles.length === 0 && (
              <p className="text-sm text-muted p-4">{filtro === 'reposicion' ? 'No hay notificaciones de reposición.' : 'No hay notificaciones.'}</p>
            )}

            {visibles.map((n) => (
              <button
                key={n.id}
                onClick={() => alPulsar(n.id, n.leida, n.enlace)}
                className={`sin-pulso w-full text-left px-4 py-3 border-b border-black/5 last:border-0 hover:bg-black/5 focus-visible:-outline-offset-2 ${
                  !n.leida ? 'bg-primary/5' : ''
                } ${n.enlace ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm text-ink ${n.leida ? '' : 'font-medium'}`}>{n.mensaje}</p>
                    <p className="text-xs text-muted mt-0.5">{formatearFechaHora(n.created_at)}</p>
                  </div>
                  {n.enlace && <ChevronRight size={16} className="text-muted shrink-0 mt-0.5" />}
                </div>
              </button>
            ))}
          </div>
      )}
    </div>
  )
}