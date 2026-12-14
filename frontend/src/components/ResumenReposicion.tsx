import { Link } from 'react-router-dom'
import { PackagePlus, ArrowRight } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useMisReposiciones } from '../hooks/useMisReposiciones'
import { formatearFechaHora, badgeEstadoReposicion } from '../lib/formato'

// Resumen de las solicitudes de reposición de la empleada, para la pantalla de Fichar.
// Si la consulta falla (p. ej. sin conexión) solo se muestra el enlace: nunca debe estorbar al fichaje.
export function ResumenReposicion() {
  const { perfil } = useAuth()
  const { reposiciones, cargando } = useMisReposiciones(perfil?.id, perfil?.nombreCompleto)

  const pendientes = reposiciones.filter((r) => r.estado === 'pendiente').length
  const aprobadas = reposiciones.filter((r) => r.estado === 'aprobada').length
  const ultima = reposiciones[0]

  return (
    <Link to="/reposicion" className="block bg-white rounded-2xl shadow-sm border border-black/5 p-4 transition-all hover:-translate-y-0.5 hover:shadow-md animate-fade-in-up">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-ink flex items-center gap-2"><PackagePlus size={16} /> Reposición de productos</p>
        <ArrowRight size={14} className="text-muted" />
      </div>
      {!cargando && ultima && (
        <>
          <p className="text-xs text-muted mt-2">{pendientes} pendiente{pendientes === 1 ? '' : 's'} · {aprobadas} aprobada{aprobadas === 1 ? '' : 's'} por entregar</p>
          <div className="flex items-center justify-between gap-2 mt-2">
            <p className="text-xs text-ink truncate">{ultima.cantidad} {ultima.productos?.unidad ?? 'ud.'} · {ultima.productos?.nombre ?? 'Producto eliminado'} <span className="text-muted">({formatearFechaHora(ultima.created_at)})</span></p>
            <span className={`text-xs px-2 py-0.5 rounded-full shrink-0 ${badgeEstadoReposicion(ultima.estado)}`}>{ultima.estado}</span>
          </div>
        </>
      )}
      {!cargando && !ultima && <p className="text-xs text-muted mt-2">Pide productos para tu portal cuando se te acaben.</p>}
    </Link>
  )
}
