import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Trophy } from 'lucide-react'
import { useReposiciones } from '../../hooks/useReposiciones'
import { useProductos } from '../../hooks/useProductos'
import { useProveedores } from '../../hooks/useProveedores'
import { usePrecios } from '../../hooks/usePrecios'
import { evaluarProducto, formatoEuros } from '../../lib/comparativaPrecios'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'

const DIAS = 30

// Demanda real (solicitudes aprobadas o entregadas de los últimos 30 días) valorada con el mejor precio de proveedor.
export function TabReposicionPrecios() {
  const { reposiciones, cargando: cr } = useReposiciones()
  const { productos, cargando: cp } = useProductos()
  const { proveedores } = useProveedores()
  const { precios, cargando: cpr } = usePrecios()

  const [desde] = useState(() => new Date(Date.now() - DIAS * 24 * 3600 * 1000).toISOString())

  const { filas, sinPrecio, total } = useMemo(() => {
    const unidades = new Map<string, number>()
    for (const r of reposiciones) {
      if (!r.producto_id || r.created_at < desde) continue
      if (r.estado !== 'aprobada' && r.estado !== 'entregada') continue
      unidades.set(r.producto_id, (unidades.get(r.producto_id) ?? 0) + r.cantidad)
    }

    const filas: { id: string; nombre: string; unidad: string; unidades: number; proveedor: string | null; precio: number | null; coste: number | null; alcanza: boolean }[] = []
    const sinPrecio: string[] = []
    for (const [productoId, cant] of unidades) {
      const producto = productos.find((p) => p.id === productoId)
      const nombre = producto?.nombre ?? 'Producto eliminado'
      const tramos = precios.filter((x) => x.producto_id === productoId)
      if (tramos.length === 0) {
        sinPrecio.push(nombre)
        continue
      }
      const ev = evaluarProducto(tramos, cant)
      const oferta = ev.mejor ?? ev.ofertas[0]
      filas.push({
        id: productoId,
        nombre,
        unidad: producto?.unidad ?? 'ud.',
        unidades: cant,
        proveedor: oferta ? (proveedores.find((p) => p.id === oferta.proveedorId)?.nombre ?? 'Proveedor') : null,
        precio: oferta?.precio ?? null,
        coste: oferta && ev.mejor ? cant * oferta.precio : null,
        alcanza: !!ev.mejor,
      })
    }
    filas.sort((a, b) => (b.coste ?? 0) - (a.coste ?? 0))
    return { filas, sinPrecio, total: filas.reduce((a, f) => a + (f.coste ?? 0), 0) }
  }, [reposiciones, productos, precios, proveedores, desde])

  if (cr || cp || cpr) {
    return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-black/5 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Gasto estimado, últimos {DIAS} días (solicitudes aprobadas y entregadas)</p>
          <p className="font-display font-extrabold text-2xl text-ink tabular-nums">{formatoEuros(total)}</p>
        </div>
        <Link to="/admin/reposicion" className="text-xs text-primary flex items-center gap-1 hover:underline">
          Planificar la compra en Ruta de compra <ArrowRight size={12} />
        </Link>
      </div>

      {sinPrecio.length > 0 && <Alert type="warning">Sin precio cargado: {sinPrecio.join(', ')}. No cuentan en el total.</Alert>}

      <div className="bg-white border border-black/5 rounded-2xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-black/5">
              <th className="p-3">Producto</th><th className="p-3">Unidades pedidas</th><th className="p-3">Mejor proveedor</th><th className="p-3">Precio</th><th className="p-3">Coste</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {filas.map((f) => (
              <tr key={f.id}>
                <td className="p-3 font-medium text-ink">{f.nombre}</td>
                <td className="p-3 tabular-nums">{f.unidades} {f.unidad}</td>
                <td className="p-3">{f.proveedor ? <span className="inline-flex items-center gap-1">{f.alcanza && <Trophy size={12} className="text-success" />}{f.proveedor}</span> : '-'}</td>
                <td className="p-3 tabular-nums">{f.precio != null ? formatoEuros(f.precio) : '-'}</td>
                <td className="p-3 tabular-nums">{f.coste != null ? formatoEuros(f.coste) : <span className="text-xs text-muted">no alcanza el mínimo</span>}</td>
              </tr>
            ))}
            {filas.length === 0 && <tr><td colSpan={5} className="p-4 text-muted">Sin solicitudes aprobadas o entregadas con precio en este periodo.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
