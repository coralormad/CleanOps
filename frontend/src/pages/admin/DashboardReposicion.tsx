import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus, PackageCheck, Hourglass, Timer, ArrowRight } from 'lucide-react'
import { useReposiciones } from '../../hooks/useReposiciones'
import { filtrarPorFechas, resumir, agruparPorProducto } from '../../lib/informeReposicion'
import { formatearHoras } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'
import { TarjetaLuz } from '../../components/TarjetaLuz'
import { NumeroAnimado } from '../../components/NumeroAnimado'
import { Alert } from '../../components/Alert'

function fechaHaceDias(dias: number): string {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  return d.toISOString().slice(0, 10)
}

interface TarjetaProps {
  etiqueta: string
  icono: typeof PackagePlus
  color: string
  indice: number
  valor?: number
  texto?: string
}

function Tarjeta({ etiqueta, icono: Icono, color, indice, valor, texto }: TarjetaProps) {
  return (
    <TarjetaLuz className="p-5 entrar transition-transform duration-300 hover:-translate-y-1" style={{ '--i': indice + 1 } as CSSProperties}>
      <div className="w-10 h-10 rounded-2xl flex items-center justify-center mb-4 text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}>
        <Icono size={20} />
      </div>
      <p className="text-xs text-muted mb-1">{etiqueta}</p>
      <p className="font-display font-extrabold text-3xl text-ink tabular-nums">
        {valor != null ? <NumeroAnimado valor={valor} /> : texto}
      </p>
    </TarjetaLuz>
  )
}

export function DashboardReposicion() {
  const { reposiciones, cargando, cambiarEstado } = useReposiciones()
  const [error, setError] = useState('')

  if (cargando) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => <div key={i} className="glass rounded-3xl p-5"><Skeleton className="h-10 w-10 mb-4 rounded-2xl" /><Skeleton className="h-3 w-24 mb-2" /><Skeleton className="h-8 w-16" /></div>)}
      </div>
    )
  }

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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tarjeta indice={1} icono={PackagePlus} color="#F59E0B" etiqueta="Pendientes de aprobar" valor={pendientes.length} />
        <Tarjeta indice={2} icono={Hourglass} color="#3B82F6" etiqueta="Aprobadas por entregar" valor={porEntregar} />
        <Tarjeta indice={3} icono={PackageCheck} color="#2BB5C4" etiqueta="Entregadas (30 días)" valor={resumen30.porEstado.entregada} />
        <Tarjeta indice={4} icono={Timer} color="#7C6BF0" etiqueta="Tiempo medio de resolución" texto={resumen30.horasMediasResolucion == null ? '-' : formatearHoras(resumen30.horasMediasResolucion)} />
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <TarjetaLuz className="p-6 entrar" style={{ '--i': 5 } as CSSProperties}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-ink text-sm">Solicitudes pendientes</h3>
            <Link to="/admin/reposicion" className="text-xs text-primary flex items-center gap-1 hover:underline">Ver todas <ArrowRight size={12} /></Link>
          </div>
          {pendientes.length === 0 && <p className="text-sm text-muted">No hay solicitudes pendientes.</p>}
          <div className="space-y-3">
            {pendientes.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
                  <p className="text-xs text-muted truncate">{r.empleadas?.nombre_completo ?? 'Empleada desconocida'} · {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => actuar(r.id, 'aprobada')} className="text-xs bg-success text-white rounded-lg px-3 py-1.5 font-medium transition-transform hover:scale-[1.03]">Aprobar</button>
                  <button onClick={() => actuar(r.id, 'rechazada')} className="text-xs bg-danger text-white rounded-lg px-3 py-1.5 font-medium transition-transform hover:scale-[1.03]">Rechazar</button>
                </div>
              </div>
            ))}
          </div>
          {pendientes.length > 5 && <p className="text-xs text-muted mt-3">y {pendientes.length - 5} más...</p>}
        </TarjetaLuz>

        <TarjetaLuz className="p-6 entrar" style={{ '--i': 6 } as CSSProperties}>
          <h3 className="font-display font-bold text-ink text-sm mb-1">Productos más pedidos</h3>
          <p className="text-xs text-muted mb-4">Últimos 30 días, en la unidad de cada producto.</p>
          {topProductos.length === 0 && <p className="text-sm text-muted">Sin solicitudes en este periodo.</p>}
          <div className="space-y-3">
            {topProductos.map((p) => (
              <div key={p.nombre}>
                <div className="flex justify-between text-sm">
                  <span className="text-ink truncate">{p.nombre}</span>
                  <span className="text-muted shrink-0 ml-2 tabular-nums">{p.unidades} {p.unidad}</span>
                </div>
                <div className="h-1.5 rounded-full bg-black/5 mt-1">
                  <div className="h-1.5 rounded-full bg-gradient-to-r from-[#2BB5C4] to-[#7C6BF0]" style={{ width: `${Math.max((p.unidades / maximo) * 100, 4)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </TarjetaLuz>
      </div>
    </div>
  )
}
