import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useReposiciones, type EstadoReposicion } from '../../hooks/useReposiciones'
import { formatearFechaHora } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'
import { Alert } from '../../components/Alert'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Filtros } from '../../components/Filtros'

type Filtro = EstadoReposicion | 'todas'

const FILTROS: Filtro[] = ['pendiente', 'aprobada', 'entregada', 'rechazada', 'todas']

export function TabReposicionSolicitudes() {
  const { reposiciones, cargando, cambiarEstado } = useReposiciones()
  const [filtro, setFiltro] = useState<Filtro>('pendiente')
  const [error, setError] = useState('')

  const actuar = async (id: string, estado: Exclude<EstadoReposicion, 'pendiente'>) => {
    const res = await cambiarEstado(id, estado)
    setError(res.ok ? '' : res.mensaje)
  }

  if (cargando) {
    return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  const visibles = filtro === 'todas' ? reposiciones : reposiciones.filter((r) => r.estado === filtro)
  const cuenta = (f: Filtro) => (f === 'todas' ? reposiciones.length : reposiciones.filter((r) => r.estado === f).length)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Filtros opciones={FILTROS} activo={filtro} onCambiar={setFiltro} cuenta={cuenta} />
        <Link to="/admin/reposicion" className="ml-auto text-xs text-primary flex items-center gap-1 hover:underline">
          Catálogo y exportación <ArrowRight size={12} />
        </Link>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="bg-white border border-black/5 rounded-2xl divide-y divide-black/5">
        {visibles.length === 0 && <p className="p-4 text-sm text-muted">No hay solicitudes con este filtro.</p>}
        {visibles.map((r) => (
          <div key={r.id} className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
              <p className="text-xs text-muted">{r.empleadas?.nombre_completo ?? 'Empleada desconocida'} · {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'} · {formatearFechaHora(r.created_at)}</p>
              {r.notas && <p className="text-xs text-muted mt-1">“{r.notas}”</p>}
            </div>
            <div className="flex flex-col items-end gap-2 shrink-0">
              <InsigniaEstado estado={r.estado} />
              <div className="flex gap-2">
                {r.estado === 'pendiente' && (
                  <>
                    <button onClick={() => actuar(r.id, 'aprobada')} className="text-xs bg-success text-white hover:bg-success/90 rounded-lg px-3 py-1.5 font-medium">Aprobar</button>
                    <button onClick={() => actuar(r.id, 'rechazada')} className="text-xs bg-danger-bg text-danger hover:bg-danger/15 rounded-lg px-3 py-1.5 font-medium">Rechazar</button>
                  </>
                )}
                {r.estado === 'aprobada' && (
                  <button onClick={() => actuar(r.id, 'entregada')} className="text-xs bg-primary text-white rounded-lg px-3 py-1.5 font-medium">Marcar entregada</button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
