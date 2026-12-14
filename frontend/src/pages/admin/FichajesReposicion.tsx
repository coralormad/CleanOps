import { useMemo, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useAdminFichajes } from '../../hooks/useAdminFichajes'
import { useReposiciones } from '../../hooks/useReposiciones'
import { filtrarPorFechas, resumir, agruparPorPortal } from '../../lib/informeReposicion'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

function hoyISO(dias = 0): string {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return d.toISOString().slice(0, 10)
}

export function TabReposicionFichajes() {
  const { perfil } = useAuth()
  const { fichajes, cargando: cargandoFich } = useAdminFichajes(perfil?.id)
  const { reposiciones, cargando } = useReposiciones()
  const [desde, setDesde] = useState(hoyISO(30))
  const [hasta, setHasta] = useState(hoyISO())
  const [portal, setPortal] = useState('')

  const enPeriodo = useMemo(() => filtrarPorFechas(reposiciones, desde, hasta), [reposiciones, desde, hasta])
  const portales = useMemo(() => agruparPorPortal(enPeriodo), [enPeriodo])

  const fichajesPorPortal = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const f of fichajes) {
      const dia = f.fecha_hora_dispositivo.slice(0, 10)
      if (dia < desde || dia > hasta) continue
      const nombre = f.ubicaciones_portales?.nombre ?? 'Portal desconocido'
      mapa.set(nombre, (mapa.get(nombre) ?? 0) + 1)
    }
    return mapa
  }, [fichajes, desde, hasta])

  if (cargando || cargandoFich) {
    return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  const nombresPortal = [...new Set([...portales.map((p) => p.nombre), ...fichajesPorPortal.keys()])].sort()
  const detalle = portal ? enPeriodo.filter((r) => (r.ubicaciones_portales?.nombre ?? 'Portal desconocido') === portal) : enPeriodo
  const resumen = resumir(detalle)
  const filasPortal = portales.filter((p) => !portal || p.nombre === portal)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-xs text-muted">Desde
          <input type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} className="block border border-black/10 rounded-xl px-3 py-2 text-sm bg-white text-ink" />
        </label>
        <label className="text-xs text-muted">Hasta
          <input type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} className="block border border-black/10 rounded-xl px-3 py-2 text-sm bg-white text-ink" />
        </label>
        <select value={portal} onChange={(e) => setPortal(e.target.value)} className="border border-black/10 rounded-xl px-3 py-2 text-sm bg-white">
          <option value="">Todos los portales</option>
          {nombresPortal.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[['Solicitudes', resumen.total], ['Pendientes', resumen.porEstado.pendiente], ['Portales con solicitudes', filasPortal.length]].map(([etiqueta, valor]) => (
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
              <th className="p-3">Portal</th><th className="p-3">Solicitudes</th><th className="p-3">Pendientes</th><th className="p-3">Fichajes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filasPortal.map((p) => (
              <tr key={p.nombre}>
                <td className="p-3 font-medium text-ink">{p.nombre}</td>
                <td className="p-3 tabular-nums">{p.solicitudes}</td>
                <td className="p-3 tabular-nums">{p.pendientes}</td>
                <td className="p-3 tabular-nums">{fichajesPorPortal.get(p.nombre) ?? 0}</td>
              </tr>
            ))}
            {filasPortal.length === 0 && <tr><td colSpan={4} className="p-4 text-muted">Sin solicitudes en este periodo.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-black/5 rounded-2xl divide-y divide-black/5">
        {detalle.length === 0 && <p className="p-4 text-sm text-muted">Sin solicitudes.</p>}
        {detalle.map((r) => (
          <div key={r.id} className="p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink truncate">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
              <p className="text-xs text-muted truncate">{r.empleadas?.nombre_completo ?? 'Empleada desconocida'} · {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'} · {formatearFechaHora(r.created_at)}</p>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
