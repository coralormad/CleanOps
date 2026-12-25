import { useState, type FormEvent } from 'react'
import { MapPin } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMisReposiciones } from '../../hooks/useMisReposiciones'
import { useProductos } from '../../hooks/useProductos'
import { useUbicaciones } from '../../hooks/useUbicaciones'
import { Skeleton } from '../../components/Skeleton'
import { Alert } from '../../components/Alert'
import { badgeEstadoReposicion } from '../../lib/formato'

const CAMPO = 'w-full border border-black/10 rounded-lg px-3 py-2 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30'

export function ReposicionEmpleadaPage() {
  const { perfil } = useAuth()
  const { reposiciones, cargando, guardando, crear } = useMisReposiciones(perfil?.id, perfil?.nombreCompleto)
  const { productos } = useProductos(true)
  const { ubicaciones } = useUbicaciones()

  const [productoId, setProductoId] = useState('')
  const [ubicacionId, setUbicacionId] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [notas, setNotas] = useState('')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMensaje(null)

    const resultado = await crear({ productoId, ubicacionId, cantidad: Number(cantidad), notas })
    if (!resultado.ok) {
      setError(resultado.mensaje)
      return
    }

    setMensaje(resultado.mensaje)
    setProductoId('')
    setCantidad('1')
    setNotas('')
  }

  return (
    <div className="space-y-4 max-w-lg">
      <form onSubmit={handleSubmit} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3 animate-fade-in-up">
        <h3 className="font-display font-bold text-ink text-sm">Solicitar reposición</h3>

        <select value={productoId} onChange={(e) => setProductoId(e.target.value)} className={CAMPO} required>
          <option value="">Producto...</option>
          {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.unidad})</option>)}
        </select>

        <select value={ubicacionId} onChange={(e) => setUbicacionId(e.target.value)} className={CAMPO} required>
          <option value="">Portal...</option>
          {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>

        <div>
          <label className="text-xs text-muted block mb-1">Cantidad</label>
          <input type="number" min={1} step={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={CAMPO} required />
        </div>

        <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Notas (opcional)" rows={2} className={CAMPO + ' resize-none'} />

        {error && <Alert type="error">{error}</Alert>}
        {mensaje && <Alert type="success">{mensaje}</Alert>}

        <button type="submit" disabled={guardando} className="bg-primary hover:bg-primary-dark transition-all hover:scale-[1.01] text-white font-medium rounded-lg px-4 py-2 text-sm disabled:opacity-50">
          {guardando ? 'Enviando...' : 'Enviar solicitud'}
        </button>
      </form>

      <div>
        <h3 className="font-display font-bold text-ink text-sm mb-2">Mis solicitudes</h3>
        <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
          {cargando && (
            <div className="p-5 space-y-4">
              {[1, 2].map((i) => <Skeleton key={i} className="h-4 w-full" />)}
            </div>
          )}
          {!cargando && reposiciones.map((r, i) => (
            <div key={r.id} className="flex items-center justify-between px-5 py-3.5 gap-3 animate-fade-in-up" style={{ animationDelay: `${i * 30}ms` }}>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{r.cantidad} {r.productos?.unidad ?? 'ud.'} · {r.productos?.nombre ?? 'Producto eliminado'}</p>
                <p className="text-xs text-muted flex items-center gap-1.5">
                  <MapPin size={11} /> {r.ubicaciones_portales?.nombre ?? 'Portal desconocido'} · {new Date(r.created_at).toLocaleDateString('es-ES')}
                </p>
              </div>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium shrink-0 ${badgeEstadoReposicion(r.estado)}`}>{r.estado}</span>
            </div>
          ))}
          {!cargando && reposiciones.length === 0 && <p className="text-sm text-muted p-5">No has solicitado ninguna reposición todavía.</p>}
        </div>
      </div>
    </div>
  )
}
