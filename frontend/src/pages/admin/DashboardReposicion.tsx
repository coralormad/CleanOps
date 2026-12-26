import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus, PackageCheck, Hourglass, Timer, ArrowRight } from 'lucide-react'
import { useReposiciones } from '../../hooks/useReposiciones'
import { filtrarPorFechas, resumir, agruparPorProducto } from '../../lib/informeReposicion'
import { formatearHoras } from '../../lib/formato'
import { Indicador } from '../../components/Indicador'
import { Alert } from '../../components/Alert'

function fechaHaceDias(dias: number): string {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return d.toISOString().slice(0, 10)
}

export function DashboardReposicion() {
  const { reposiciones, cargando, cambiarEstado } = useReposiciones()
  const [error, setError] = useState('')

  const ultimos30 = filtrarPorFechas(reposiciones, fechaHaceDias(30), new Date().toISOString().slice(0, 10))
  const resumen30 = resumir(ultimos30)
  const pendientes = reposiciones.filter((r) => r.estado === 'pendiente')
  const porEntregar = reposiciones.filter((r) => r.estado === 'aprobada').length
  const topProductos = agruparPorProducto(ultimos30).slice(0, 5)
  const maximo = topProductos[0]?.unidades ?? 1

  const actuar = async (id: string, estado: 'aprobada' | 'rechazada') => {
    const res = await cambiarEstado(id, estado)
    setError(res.ok ? '' : res.mensaje)
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Indicador cargando={cargando} icono={PackagePlus} etiqueta="Pendientes de aprobar" atencion={pendientes.length > 0} valor={pendientes.length} />
        <Indicador cargando={cargando} icono={Hourglass} etiqueta="Aprobadas por entregar" valor={porEntregar} />
        <Indicador cargando={cargando} icono={PackageCheck} etiqueta="Entregadas (30 días)" valor={resumen30.porEstado.entregada} />
        <Indicador cargando={cargando} icono={Timer} etiqueta="Tiempo medio de resolución" valor={resumen30.horasMediasResolucion == null ? '-' : formatearHoras(resumen30.horasMediasResolucion)} />
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass rounded-2xl p-4 sm:p-6 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-ink">Solicitudes pendientes</h3>
            <Link to="/admin/reposicion" className="text-xs text-primary flex items-center gap-1 hover:underline">Ver todas <ArrowRight size={12} /></Link>
          </div>
          {cargando && <p className="text-sm text-muted">Cargando…</p>}
          {!cargando && pendientes.length === 0 && <p className="text-sm text-muted">No hay solicitudes pendientes.</p>}
          <div className="space-y-3">
            {pendientes.slice(0, 5).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-medium text-ink truncate">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
                  <p className="text-xs text-muted truncate">{r.empleadas?.nombre_completo ?? 'Empleada desconocida'} · {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => actuar(r.id, 'aprobada')} className="text-xs bg-success text-white hover:bg-success/90 rounded-lg px-3 py-1.5 font-medium">Aprobar</button>
                  <button onClick={() => actuar(r.id, 'rechazada')} className="text-xs bg-danger-bg text-danger hover:bg-danger/15 rounded-lg px-3 py-1.5 font-medium">Rechazar</button>
                </div>
              </div>
            ))}
          </div>
          {pendientes.length > 5 && <p className="text-xs text-muted mt-3">y {pendientes.length - 5} más...</p>}
        </section>

        <section className="glass rounded-2xl p-4 sm:p-6 min-w-0">
          <h3 className="font-display font-bold text-ink mb-1">Productos más pedidos</h3>
          <p className="text-xs text-muted mb-4">Últimos 30 días, en la unidad de cada producto.</p>
          {!cargando && topProductos.length === 0 && <p className="text-sm text-muted">Sin solicitudes en este periodo.</p>}
          <div className="space-y-3">
            {topProductos.map((p) => (
              <div key={p.nombre}>
                <div className="flex justify-between text-sm">
                  <span className="text-ink truncate">{p.nombre}</span>
                  <span className="text-muted shrink-0 ml-2 tabular-nums">{p.unidades} {p.unidad}</span>
                </div>
                <div className="h-1.5 rounded-full bg-black/5 mt-1">
                  <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.max((p.unidades / maximo) * 100, 4)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
