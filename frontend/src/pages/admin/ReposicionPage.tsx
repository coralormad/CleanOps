import { useState, type FormEvent } from 'react'
import { Download, MapPin, Pencil, Plus, User } from 'lucide-react'
import { useProductos, type Producto } from '../../hooks/useProductos'
import { useReposiciones, type EstadoReposicion } from '../../hooks/useReposiciones'
import { Skeleton } from '../../components/Skeleton'
import { Alert } from '../../components/Alert'
import { TabComparativo, TabProveedores, TabRuta } from './ReposicionCompras'
import { Modal } from '../../components/Modal'
import { badgeEstadoReposicion } from '../../lib/formato'
import { descargarCSV } from '../../lib/csvExport'

type Tab = 'solicitudes' | 'productos' | 'comparativo' | 'proveedores' | 'ruta'
type Filtro = 'todas' | EstadoReposicion

const FILTROS: Filtro[] = ['todas', 'pendiente', 'aprobada', 'entregada', 'rechazada']
const INPUT = 'w-full border border-black/10 rounded-lg px-3 py-2 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30'

function TabSolicitudes() {
  const { reposiciones, cargando, cambiarEstado } = useReposiciones()
  const [filtro, setFiltro] = useState<Filtro>('pendiente')
  const [error, setError] = useState('')

  const visibles = filtro === 'todas' ? reposiciones : reposiciones.filter((r) => r.estado === filtro)

  const actuar = async (id: string, estado: Exclude<EstadoReposicion, 'pendiente'>) => {
    const res = await cambiarEstado(id, estado)
    setError(res.ok ? '' : res.mensaje)
  }

  // Evita que Excel interprete texto libre como fórmula (=, +, -, @).
  const seguro = (texto: string) => (/^[=+\-@]/.test(texto) ? "'" + texto : texto)

  const exportar = () => {
    descargarCSV(
      'reposiciones_' + filtro + '_' + new Date().toISOString().slice(0, 10) + '.csv',
      visibles.map((r) => ({
        Fecha: new Date(r.created_at).toLocaleDateString('es-ES'),
        Empleada: seguro(r.empleadas?.nombre_completo ?? ''),
        Portal: seguro(r.ubicaciones_portales?.nombre ?? ''),
        Producto: seguro(r.productos?.nombre ?? ''),
        Cantidad: r.cantidad,
        Unidad: seguro(r.productos?.unidad ?? ''),
        Estado: r.estado,
        Notas: seguro(r.notas ?? ''),
      })),
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {FILTROS.map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`text-xs px-3 py-1.5 rounded-full font-medium capitalize transition-colors ${filtro === f ? 'bg-primary text-white' : 'bg-black/5 text-ink'}`}
          >
            {f}
          </button>
        ))}
        <button onClick={exportar} disabled={visibles.length === 0} className="ml-auto flex items-center gap-2 text-xs bg-primary text-white rounded-lg px-3 py-2 font-medium transition-all hover:scale-[1.03] disabled:opacity-50">
          <Download size={13} /> Exportar CSV
        </button>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      {cargando && (
        <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
        </div>
      )}

      {!cargando && visibles.length === 0 && (
        <p className="text-sm text-muted bg-white border border-black/5 rounded-2xl shadow-sm p-5">No hay solicitudes en este estado.</p>
      )}

      {!cargando && visibles.map((r, i) => (
        <div key={r.id} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-2 animate-fade-in-up" style={{ animationDelay: `${i * 25}ms` }}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-medium text-ink text-sm">
              {r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}
            </p>
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
          </div>
          <p className="text-xs text-muted flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5"><User size={12} /> {r.empleadas?.nombre_completo ?? 'Empleada desconocida'}</span>
            <span className="flex items-center gap-1.5"><MapPin size={12} /> {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'}</span>
            <span>{new Date(r.created_at).toLocaleDateString('es-ES')}</span>
          </p>
          {r.notas && <p className="text-xs text-muted italic">"{r.notas}"</p>}

          {(r.estado === 'pendiente' || r.estado === 'aprobada') && (
            <div className="flex gap-2 pt-1">
              {r.estado === 'pendiente' && (
                <button onClick={() => actuar(r.id, 'aprobada')} className="flex-1 sm:flex-none text-xs bg-success text-white rounded-lg px-4 py-2 font-medium transition-transform hover:scale-[1.02]">Aprobar</button>
              )}
              {r.estado === 'aprobada' && (
                <button onClick={() => actuar(r.id, 'entregada')} className="flex-1 sm:flex-none text-xs bg-primary text-white rounded-lg px-4 py-2 font-medium transition-transform hover:scale-[1.02]">Marcar entregada</button>
              )}
              <button onClick={() => actuar(r.id, 'rechazada')} className="flex-1 sm:flex-none text-xs bg-danger text-white rounded-lg px-4 py-2 font-medium transition-transform hover:scale-[1.02]">Rechazar</button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function FormProducto({ inicial, guardando, onGuardar, etiqueta }: {
  inicial?: Producto
  guardando: boolean
  onGuardar: (nombre: string, unidad: string) => Promise<void>
  etiqueta: string
}) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '')
  const [unidad, setUnidad] = useState(inicial?.unidad ?? '')

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nombre.trim()) return
    await onGuardar(nombre, unidad)
    if (!inicial) { setNombre(''); setUnidad('') }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <input type="text" placeholder="Nombre del producto" value={nombre} onChange={(e) => setNombre(e.target.value)} className={INPUT} required />
      <input type="text" placeholder="Unidad (ej. botella, caja, rollo)" value={unidad} onChange={(e) => setUnidad(e.target.value)} className={INPUT} />
      <button type="submit" disabled={guardando} className="w-full bg-primary text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2">
        {!inicial && <Plus size={15} />} {guardando ? 'Guardando...' : etiqueta}
      </button>
    </form>
  )
}

function TabProductos() {
  const { productos, cargando, guardando, crear, actualizar, alternarActivo } = useProductos()
  const [editando, setEditando] = useState<Producto | null>(null)
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  return (
    <div className="space-y-4">
      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5">
        <FormProducto
          guardando={guardando}
          etiqueta="Añadir producto"
          onGuardar={async (n, u) => {
            const res = await crear({ nombre: n, unidad: u })
            setMensaje({ ok: res.ok, texto: res.mensaje })
          }}
        />
      </div>

      {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        {cargando && <div className="p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-6 w-full" />)}</div>}
        {!cargando && productos.length === 0 && <p className="text-sm text-muted p-5">Aún no hay productos.</p>}
        {!cargando && productos.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className={`text-sm font-medium truncate ${p.activo ? 'text-ink' : 'text-muted line-through'}`}>{p.nombre}</p>
              <p className="text-xs text-muted">{p.unidad}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button onClick={() => setEditando(p)} className="text-muted hover:text-ink transition-colors" aria-label={'Editar ' + p.nombre}>
                <Pencil size={15} />
              </button>
              <button onClick={() => alternarActivo(p.id, !p.activo)} className={`text-xs px-3 py-1.5 rounded-full font-medium ${p.activo ? 'bg-success-bg text-success' : 'bg-black/5 text-muted'}`}>
                {p.activo ? 'Activo' : 'Inactivo'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {editando && (
        <Modal titulo="Editar producto" onCerrar={() => setEditando(null)}>
          <FormProducto
            inicial={editando}
            guardando={guardando}
            etiqueta="Guardar cambios"
            onGuardar={async (n, u) => {
              const res = await actualizar(editando.id, { nombre: n, unidad: u })
              setMensaje({ ok: res.ok, texto: res.mensaje })
              if (res.ok) setEditando(null)
            }}
          />
        </Modal>
      )}
    </div>
  )
}

export function ReposicionPage() {
  const [tab, setTab] = useState<Tab>('solicitudes')
  const clase = (t: Tab) => `px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-primary text-primary' : 'border-transparent text-muted'}`

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-black/5 overflow-x-auto whitespace-nowrap">
        <button onClick={() => setTab('solicitudes')} className={clase('solicitudes')}>Solicitudes</button>
        <button onClick={() => setTab('productos')} className={clase('productos')}>Productos</button>
        <button onClick={() => setTab('comparativo')} className={clase('comparativo')}>Comparativo</button>
        <button onClick={() => setTab('proveedores')} className={clase('proveedores')}>Proveedores</button>
        <button onClick={() => setTab('ruta')} className={clase('ruta')}>Ruta de compra</button>
      </div>

      {tab === 'solicitudes' && <TabSolicitudes />}
      {tab === 'productos' && <TabProductos />}
      {tab === 'comparativo' && <TabComparativo />}
      {tab === 'proveedores' && <TabProveedores />}
      {tab === 'ruta' && <TabRuta />}
    </div>
  )
}
