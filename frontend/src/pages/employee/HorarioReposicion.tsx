import { Link } from 'react-router-dom'
import { Building2, PackagePlus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMisTurnos } from '../../hooks/useMisTurnos'
import { useMisReposiciones } from '../../hooks/useMisReposiciones'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

const DIAS_SEMANA = ['', 'Lunes', 'Martes', 'Miercoles', 'Jueves', 'Viernes', 'Sabado', 'Domingo']

export function TabReposicionHorario() {
  const { perfil } = useAuth()
  const { turnos, cargando: cargandoTurnos } = useMisTurnos(perfil?.id)
  const { reposiciones, cargando } = useMisReposiciones(perfil?.id, perfil?.nombreCompleto)

  if (cargandoTurnos || cargando) {
    return <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
  }

  const nombres = [...new Set(turnos.map((t) => t.ubicaciones_portales?.nombre ?? 'Edificio'))]
  if (nombres.length === 0) return <p className="text-sm text-muted">No tienes turnos asignados todavia.</p>

  return (
    <div className="space-y-3">
      {nombres.map((nombre, i) => {
        const dias = turnos.filter((t) => (t.ubicaciones_portales?.nombre ?? 'Edificio') === nombre).map((t) => DIAS_SEMANA[t.dia_semana])
        const solicitudes = reposiciones.filter((r) => r.ubicaciones_portales?.nombre === nombre).slice(0, 5)
        return (
          <div key={nombre} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3 animate-fade-in-up" style={{ animationDelay: `${i * 30}ms` }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display font-bold text-ink text-sm flex items-center gap-1.5"><Building2 size={14} /> {nombre}</p>
                <p className="text-xs text-muted">{dias.join(', ')}</p>
              </div>
              <Link to="/reposicion" className="shrink-0 flex items-center gap-1.5 text-xs bg-primary text-white rounded-lg px-3 py-1.5 font-medium transition-transform hover:scale-[1.03]">
                <PackagePlus size={13} /> Pedir producto
              </Link>
            </div>
            {solicitudes.length === 0 ? (
              <p className="text-xs text-muted">Sin solicitudes de reposición para este edificio.</p>
            ) : (
              <div className="divide-y divide-black/5">
                {solicitudes.map((r) => (
                  <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                    <p className="text-xs text-ink truncate">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'} <span className="text-muted">({formatearFechaHora(r.created_at)})</span></p>
                    <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
