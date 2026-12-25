import { useMemo, useState } from 'react'
import { useReposiciones } from '../../hooks/useReposiciones'
import { useEmpleadas } from '../../hooks/useEmpleadas'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

export function TabReposicionEmpleadas() {
  const { reposiciones, cargando } = useReposiciones()
  const { empleadas, cargando: cargandoEmp } = useEmpleadas()
  const [seleccion, setSeleccion] = useState('')

  const filas = useMemo(() => {
    return empleadas
      .filter((e) => e.rol === 'empleada')
      .map((e) => {
        const suyas = reposiciones.filter((r) => r.empleada_id === e.id)
        const cuenta = (estado: string) => suyas.filter((r) => r.estado === estado).length
        return {
          id: e.id,
          nombre: e.nombre_completo,
          activo: e.activo,
          solicitudes: suyas.length,
          pendientes: cuenta('pendiente'),
          entregadas: cuenta('entregada'),
          rechazadas: cuenta('rechazada'),
          ultima: suyas[0]?.created_at ?? null, // el hook ordena por fecha descendente
        }
      })
      .filter((f) => f.activo || f.solicitudes > 0)
      .sort((a, b) => b.solicitudes - a.solicitudes || a.nombre.localeCompare(b.nombre))
  }, [empleadas, reposiciones])

  if (cargando || cargandoEmp) {
    return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  const visibles = seleccion ? filas.filter((f) => f.id === seleccion) : filas
  const historial = seleccion ? reposiciones.filter((r) => r.empleada_id === seleccion) : []
  const total = visibles.reduce((a, f) => a + f.solicitudes, 0)
  const pendientes = visibles.reduce((a, f) => a + f.pendientes, 0)
  const entregadas = visibles.reduce((a, f) => a + f.entregadas, 0)

  return (
    <div className="space-y-4">
      <select value={seleccion} onChange={(e) => setSeleccion(e.target.value)} className="border border-black/10 rounded-xl px-3 py-2 text-sm bg-white">
        <option value="">Todas las empleadas</option>
        {filas.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
      </select>

      <div className="grid grid-cols-3 gap-3">
        {[['Solicitudes', total], ['Pendientes', pendientes], ['Entregadas', entregadas]].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="bg-white border border-black/5 rounded-2xl p-4">
            <p className="text-xs text-muted">{etiqueta}</p>
            <p className="font-display font-extrabold text-2xl text-ink tabular-nums">{valor}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-black/5 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-black/5">
              <th className="p-3">Empleada</th><th className="p-3">Solicitudes</th><th className="p-3">Pendientes</th>
              <th className="p-3">Entregadas</th><th className="p-3">Rechazadas</th><th className="p-3">Última</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {visibles.map((f) => (
              <tr key={f.id} onClick={() => setSeleccion(f.id)} className="cursor-pointer hover:bg-black/[0.02]">
                <td className="p-3 font-medium text-ink">{f.nombre}{!f.activo && <span className="text-xs text-muted"> (inactiva)</span>}</td>
                <td className="p-3 tabular-nums">{f.solicitudes}</td>
                <td className="p-3 tabular-nums">{f.pendientes}</td>
                <td className="p-3 tabular-nums">{f.entregadas}</td>
                <td className="p-3 tabular-nums">{f.rechazadas}</td>
                <td className="p-3 text-muted">{f.ultima ? formatearFechaHora(f.ultima) : '-'}</td>
              </tr>
            ))}
            {visibles.length === 0 && <tr><td colSpan={6} className="p-4 text-muted">Sin datos.</td></tr>}
          </tbody>
        </table>
      </div>

      {seleccion && (
        <div className="bg-white border border-black/5 rounded-2xl divide-y divide-black/5">
          {historial.length === 0 && <p className="p-4 text-sm text-muted">Esta empleada no tiene solicitudes.</p>}
          {historial.map((r) => (
            <div key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
                <p className="text-xs text-muted truncate">{r.ubicaciones_portales?.nombre ?? 'Portal desconocido'} · {formatearFechaHora(r.created_at)}</p>
              </div>
              <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
