import { Link } from 'react-router-dom'
import { PackagePlus } from 'lucide-react'
import { useMisReposiciones } from '../../hooks/useMisReposiciones'
import { useMisFichajes } from '../../hooks/useMisFichajes'
import { filtrarPorFechas } from '../../lib/informeReposicion'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

interface Props {
  empleadaId: string | undefined
  nombreEmpleada: string | undefined
  desde: string
  hasta: string
  ubicacionId: string
  nombreUbicacion: string | undefined
}

// Mismas fechas y edificio que la pestaña Fichajes; el edificio se compara por nombre.
export function TabReposicionHistorial({ empleadaId, nombreEmpleada, desde, hasta, ubicacionId, nombreUbicacion }: Props) {
  const { reposiciones, cargando } = useMisReposiciones(empleadaId, nombreEmpleada)
  const { fichajes, cargando: cargandoFichajes } = useMisFichajes(empleadaId, {
    desde: desde ? desde + 'T00:00:00' : undefined,
    hasta: hasta ? hasta + 'T23:59:59' : undefined,
    ubicacionId: ubicacionId || undefined,
  })

  if (cargando || cargandoFichajes) {
    return <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
  }

  const enFechas = filtrarPorFechas(reposiciones, desde || '0000-01-01', hasta || '9999-12-31')
  const visibles = ubicacionId ? enFechas.filter((r) => r.ubicaciones_portales?.nombre === nombreUbicacion) : enFechas

  const fichajesPorEdificio = new Map<string, number>()
  for (const f of fichajes) {
    const nombre = f.ubicaciones_portales?.nombre ?? 'Edificio'
    fichajesPorEdificio.set(nombre, (fichajesPorEdificio.get(nombre) ?? 0) + 1)
  }
  const edificios = [...new Set(visibles.map((r) => r.ubicaciones_portales?.nombre ?? 'Edificio'))]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted">{visibles.length} solicitud{visibles.length === 1 ? '' : 'es'} en este periodo</p>
        <Link to="/reposicion" className="flex items-center gap-1.5 text-xs bg-primary text-white rounded-lg px-3 py-1.5 font-medium transition-transform hover:scale-[1.03]">
          <PackagePlus size={13} /> Nueva solicitud
        </Link>
      </div>

      {visibles.length === 0 && <p className="text-sm text-muted bg-white border border-black/5 rounded-2xl shadow-sm p-5">No hay solicitudes de reposición con estos filtros.</p>}

      {edificios.map((edificio) => (
        <div key={edificio} className="bg-white border border-black/5 rounded-2xl shadow-sm">
          <p className="px-4 pt-3 text-sm font-medium text-ink">
            {edificio} <span className="text-xs font-normal text-muted">· {fichajesPorEdificio.get(edificio) ?? 0} fichajes en el periodo</span>
          </p>
          <div className="divide-y divide-black/5">
            {visibles.filter((r) => (r.ubicaciones_portales?.nombre ?? 'Edificio') === edificio).map((r) => (
              <div key={r.id} className="px-4 py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-ink">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
                  <p className="text-xs text-muted">{formatearFechaHora(r.created_at)}</p>
                  {r.notas && <p className="text-xs text-muted mt-1">“{r.notas}”</p>}
                </div>
                <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
