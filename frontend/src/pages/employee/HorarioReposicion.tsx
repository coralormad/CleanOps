import { Link } from 'react-router-dom'
import { Building2, PackagePlus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMisTurnos } from '../../hooks/useMisTurnos'
import { useMisReposiciones } from '../../hooks/useMisReposiciones'
import { formatearFechaHora } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'
import { InsigniaEstado } from '../../components/InsigniaEstado'

const DIAS_SEMANA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export function TabReposicionHorario() {
  const { perfil } = useAuth()
  const { turnos, cargando: cargandoTurnos } = useMisTurnos(perfil?.id)
  const { reposiciones, cargando } = useMisReposiciones(perfil?.id, perfil?.nombreCompleto)

  if (cargandoTurnos || cargando) {
    return <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
  }

  const nombres = [...new Set(turnos.map((t) => t.ubicaciones_portales?.nombre ?? 'Edificio'))]
  if (nombres.length === 0) return <p className="text-sm text-muted">No tienes turnos asignados todavía.</p>

  return (
    <div className="space-y-3">
      {nombres.map((nombre) => {
        const dias = turnos.filter((t) => (t.ubicaciones_portales?.nombre ?? 'Edificio') === nombre).map((t) => DIAS_SEMANA[t.dia_semana])
        const solicitudes = reposiciones.filter((r) => r.ubicaciones_portales?.nombre === nombre).slice(0, 5)
        return (
          <div key={nombre} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display font-bold text-ink text-sm flex items-center gap-1.5"><Building2 size={14} /> {nombre}</p>
                <p className="text-xs text-muted">{dias.join(', ')}</p>
              </div>
              <Link to="/reposicion" className="shrink-0 flex items-center gap-1.5 text-xs bg-primary text-white rounded-lg px-3 py-1.5 font-medium">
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
                    <InsigniaEstado estado={r.estado} />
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
