import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Package } from 'lucide-react'
import { useProductos } from '../../hooks/useProductos'
import { useUbicaciones, type Ubicacion } from '../../hooks/useUbicaciones'
import { useProductosUbicacion } from '../../hooks/useProductosUbicacion'
import { ProductosEdificioModal } from '../../components/ProductosEdificioModal'
import { Skeleton } from '../../components/Skeleton'

function FilaEdificio({ ubicacion, productos }: { ubicacion: Ubicacion; productos: { id: string; nombre: string }[] }) {
  const { asignados, cargando } = useProductosUbicacion(ubicacion.id)
  const [editando, setEditando] = useState(false)
  const nombres = productos.filter((p) => asignados.includes(p.id)).map((p) => p.nombre)

  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink truncate">{ubicacion.nombre}</p>
        <p className="text-xs text-muted truncate">
          {cargando ? 'Cargando...' : nombres.length === 0 ? 'Sin productos asignados' : `${nombres.length}: ${nombres.join(', ')}`}
        </p>
      </div>
      <button onClick={() => setEditando(true)} className="shrink-0 flex items-center gap-1.5 text-xs bg-black/5 hover:bg-black/10 transition-all hover:scale-[1.03] rounded-lg px-3 py-1.5">
        <Package size={13} /> Editar
      </button>
      {editando && <ProductosEdificioModal ubicacionId={ubicacion.id} nombreEdificio={ubicacion.nombre} onCerrar={() => setEditando(false)} />}
    </div>
  )
}

export function TabReposicionConfiguracion() {
  const { productos, cargando: cargandoProductos } = useProductos()
  const { ubicaciones, cargando: cargandoUbicaciones } = useUbicaciones()

  if (cargandoProductos || cargandoUbicaciones) {
    return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  const activos = productos.filter((p) => p.activo).length

  return (
    <div className="space-y-4">
      <div className="bg-white border border-black/5 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Catálogo de productos</p>
          <p className="text-xs text-muted">{activos} activos · {productos.length - activos} inactivos</p>
        </div>
        <Link to="/admin/reposicion" className="text-xs text-primary flex items-center gap-1 hover:underline">
          Gestionar productos y proveedores <ArrowRight size={12} />
        </Link>
      </div>

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        <p className="px-5 py-3 text-xs text-muted">Productos asignados a cada edificio (base del cuestionario de fin de turno y de las solicitudes).</p>
        {ubicaciones.length === 0 && <p className="px-5 py-4 text-sm text-muted">No hay ubicaciones todavía.</p>}
        {ubicaciones.map((u) => <FilaEdificio key={u.id} ubicacion={u} productos={productos.filter((p) => p.activo)} />)}
      </div>

      <div className="bg-white border border-black/5 rounded-2xl p-5">
        <p className="text-sm font-medium text-ink mb-2">Scripts SQL de Reposición</p>
        <p className="text-xs text-muted">Ejecutar en el SQL Editor de Supabase, en este orden:</p>
        <ol className="list-decimal pl-5 mt-2 text-xs text-muted space-y-1 font-mono">
          <li>docs/reposicion.sql</li>
          <li>docs/reposicion_proveedores.sql</li>
          <li>docs/reposicion_proveedores_online.sql</li>
          <li>supabase/sql/fase3_proveedores_precios.sql</li>
        </ol>
      </div>
    </div>
  )
}
