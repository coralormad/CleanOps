import { useState } from 'react'
import { Modal } from './Modal'
import { Alert } from './Alert'
import type { ProductoCuestionario } from '../hooks/useCuestionarioSalida'
import type { RespuestaCuestionario } from '../lib/offlineQueue'

interface Props {
  productos: ProductoCuestionario[]
  onEnviar: (respuestas: RespuestaCuestionario[]) => void
  onCancelar: () => void
}

// Cuestionario obligatorio de fin de turno: tick = producto usado + cantidad aproximada
export function CuestionarioSalidaModal({ productos, onEnviar, onCancelar }: Props) {
  const [usados, setUsados] = useState<Record<string, boolean>>({})
  const [cantidades, setCantidades] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const handleEnviar = () => {
    const respuestas: RespuestaCuestionario[] = []
    for (const p of productos) {
      const usado = !!usados[p.id]
      const cantidad = parseFloat((cantidades[p.id] ?? '').replace(',', '.'))
      if (usado && (isNaN(cantidad) || cantidad <= 0)) {
        setError('Indica la cantidad aproximada de "' + p.nombre + '".')
        return
      }
      respuestas.push({ productoId: p.id, usado, cantidadAprox: usado ? cantidad : null })
    }
    setError(null)
    onEnviar(respuestas)
  }

  return (
    <Modal titulo="Cuestionario de fin de turno" onCerrar={onCancelar} cerrarAlTocarFuera={false}>
      <div className="space-y-3">
        <p className="text-xs text-muted">Marca los productos que has usado e indica la cantidad aproximada.</p>

        <div className="max-h-72 overflow-y-auto divide-y divide-black/5">
          {productos.map((p) => (
            <div key={p.id} className="py-1.5 space-y-2">
              <label className="flex items-center gap-3 min-h-11 text-sm text-ink cursor-pointer">
                <input type="checkbox" checked={!!usados[p.id]} onChange={(e) => setUsados((u) => ({ ...u, [p.id]: e.target.checked }))} className="size-5" />
                {p.nombre}
              </label>
              {usados[p.id] && (
                <div className="flex items-center gap-2 pl-8">
                  <input type="number" inputMode="decimal" min="0" step="any" value={cantidades[p.id] ?? ''} onChange={(e) => setCantidades((c) => ({ ...c, [p.id]: e.target.value }))} placeholder="Cantidad" aria-label={'Cantidad de ' + p.nombre} className="w-28 border border-black/10 rounded-lg px-3 py-1.5 text-sm" />
                  <span className="text-xs text-muted">{p.unidad}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {error && <Alert type="error">{error}</Alert>}

        <button onClick={handleEnviar} className="w-full bg-primary hover:bg-primary-dark text-white font-medium rounded-lg px-4 py-3 text-sm">
          Enviar y fichar salida
        </button>
      </div>
    </Modal>
  )
}
