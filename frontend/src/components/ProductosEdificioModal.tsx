import { useState } from 'react'
import { Modal } from './Modal'
import { Alert } from './Alert'
import { useProductos } from '../hooks/useProductos'
import { useProductosUbicacion } from '../hooks/useProductosUbicacion'

interface Props {
  ubicacionId: string
  nombreEdificio: string
  onCerrar: () => void
}

// Asignación de productos de limpieza a un edificio (base del cuestionario de fin de turno)
export function ProductosEdificioModal({ ubicacionId, nombreEdificio, onCerrar }: Props) {
  const { productos, cargando: cargandoProductos } = useProductos(true)
  const { asignados, cargando, guardando, guardar } = useProductosUbicacion(ubicacionId)
  const [edicion, setEdicion] = useState<string[] | null>(null)
  const seleccion = edicion ?? asignados
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  const alternar = (id: string) =>
    setEdicion((actual) => {
      const s = actual ?? asignados
      return s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    })

  const handleGuardar = async () => {
    const r = await guardar(seleccion)
    setMensaje({ ok: r.ok, texto: r.mensaje })
  }

  return (
    <Modal titulo={'Productos de ' + nombreEdificio} onCerrar={onCerrar}>
      <div className="space-y-3">
        <p className="text-xs text-muted">Estos productos aparecen en el cuestionario de fin de turno de este edificio.</p>

        {(cargando || cargandoProductos) && <p className="text-sm text-muted">Cargando...</p>}
        {!cargando && !cargandoProductos && productos.length === 0 && <p className="text-sm text-muted">No hay productos activos todavía.</p>}

        <div className="max-h-64 overflow-y-auto divide-y divide-black/5">
          {productos.map((p) => (
            <label key={p.id} className="flex items-center gap-3 min-h-11 py-1.5 text-sm text-ink cursor-pointer">
              <input type="checkbox" checked={seleccion.includes(p.id)} onChange={() => alternar(p.id)} className="size-5" />
              <span>{p.nombre} <span className="text-muted">({p.unidad})</span></span>
            </label>
          ))}
        </div>

        {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}

        <button onClick={handleGuardar} disabled={guardando || cargando} className="w-full bg-primary hover:bg-primary-dark transition-colors text-white font-medium rounded-lg px-4 py-2 text-sm">
          {guardando ? 'Guardando...' : 'Guardar'}
        </button>
      </div>
    </Modal>
  )
}
