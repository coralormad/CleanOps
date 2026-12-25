import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMisReposiciones } from '../../hooks/useMisReposiciones'
import type { EstadoReposicion } from '../../hooks/useReposiciones'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

type Filtro = EstadoReposicion | 'todas'

const FILTROS: Filtro[] = ['todas', 'pendiente', 'aprobada', 'entregada', 'rechazada']

export function TabReposicionJustificantes() {
  const { perfil } = useAuth()
  const { reposiciones, cargando } = useMisReposiciones(perfil?.id, perfil?.nombreCompleto)
  const [filtro, setFiltro] = useState<Filtro>('todas')

  if (cargando) {
    return <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
  }

  const visibles = filtro === 'todas' ? reposiciones : reposiciones.filter((r) => r.estado === filtro)
  const cuenta = (f: Filtro) => (f === 'todas' ? reposiciones.length : reposiciones.filter((r) => r.estado === f).length)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <button key={f} onClick={() => setFiltro(f)} className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${filtro === f ? 'border-primary bg-primary/5 text-primary' : 'border-black/10 bg-white text-muted'}`}>
            {f} ({cuenta(f)})
          </button>
        ))}
        <Link to="/reposicion" className="ml-auto flex items-center gap-1.5 text-xs bg-primary text-white rounded-lg px-3 py-1.5 font-medium transition-transform hover:scale-[1.03]">
          <PackagePlus size={13} /> Nueva solicitud
        </Link>
      </div>

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        {visibles.length === 0 && <p className="text-sm text-muted p-5">No hay solicitudes de reposición con este filtro.</p>}
        {visibles.map((r) => (
          <div key={r.id} className="p-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
              <p className="text-xs text-muted">{r.ubicaciones_portales?.nombre ?? 'Edificio'} · {formatearFechaHora(r.created_at)}</p>
              {r.notas && <p className="text-xs text-muted mt-1">“{r.notas}”</p>}
            </div>
            <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
