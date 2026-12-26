import { useState } from 'react'
import { Calendar, User } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useAdminJustificantes } from '../../hooks/useAdminJustificantes'
import { Skeleton } from '../../components/Skeleton'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionSolicitudes } from './SolicitudesReposicion'
import { formatearDia } from '../../lib/formato'

function TabJustificantes() {
  const { perfil } = useAuth()
  const { justificantes, cargando, revisar } = useAdminJustificantes(perfil?.id)

  if (cargando) {
    return (
      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
      </div>
    )
  }

  if (justificantes.length === 0) {
    return <p className="text-sm text-muted bg-white border border-black/5 rounded-2xl shadow-sm p-5">No hay solicitudes todavía.</p>
  }

  return (
    <>
      {/* Vista movil: tarjetas apiladas */}
      <div className="sm:hidden space-y-3">
        {justificantes.map((j) => (
          <div key={j.id} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium text-ink text-sm flex items-center gap-1.5">
                <User size={13} /> {j.empleadas?.nombre_completo ?? 'Empleada desconocida'}
              </p>
              <InsigniaEstado estado={j.estado} />
            </div>
            <p className="text-sm text-ink first-letter:uppercase">{j.tipo.replace('_', ' ')}</p>
            <p className="text-xs text-muted flex items-center gap-1.5">
              <Calendar size={12} /> {formatearDia(j.fecha_inicio)} – {formatearDia(j.fecha_fin)}
            </p>
            {j.motivo && <p className="text-xs text-muted italic">"{j.motivo}"</p>}

            {j.estado === 'pendiente' && (
              <div className="flex gap-2 pt-1">
                <button onClick={() => revisar(j.id, 'aprobado')} className="flex-1 text-xs bg-success text-white hover:bg-success/90 rounded-lg px-3 py-2 font-medium">
                  Aprobar
                </button>
                <button onClick={() => revisar(j.id, 'rechazado')} className="flex-1 text-xs bg-danger-bg text-danger hover:bg-danger/15 rounded-lg px-3 py-2 font-medium">
                  Rechazar
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Vista tablet/escritorio: tabla */}
      <div className="hidden sm:block bg-white border border-black/5 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/5 bg-black/[0.02]">
                <th className="text-left font-medium text-muted px-4 py-3">Empleada</th>
                <th className="text-left font-medium text-muted px-4 py-3">Tipo</th>
                <th className="text-left font-medium text-muted px-4 py-3">Fechas</th>
                <th className="text-left font-medium text-muted px-4 py-3">Motivo</th>
                <th className="text-left font-medium text-muted px-4 py-3">Estado</th>
                <th className="text-left font-medium text-muted px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {justificantes.map((j) => (
                <tr key={j.id} className="transition-colors hover:bg-black/[0.02]">
                  <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{j.empleadas?.nombre_completo ?? 'Empleada desconocida'}</td>
                  <td className="px-4 py-3 text-ink whitespace-nowrap first-letter:uppercase">{j.tipo.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-ink whitespace-nowrap">{formatearDia(j.fecha_inicio)} – {formatearDia(j.fecha_fin)}</td>
                  <td className="px-4 py-3 text-muted max-w-xs truncate">{j.motivo || '-'}</td>
                  <td className="px-4 py-3">
                    <InsigniaEstado estado={j.estado} />
                  </td>
                  <td className="px-4 py-3">
                    {j.estado === 'pendiente' && (
                      <div className="flex gap-2">
                        <button onClick={() => revisar(j.id, 'aprobado')} className="text-xs bg-success text-white hover:bg-success/90 rounded-lg px-3 py-1.5 font-medium">Aprobar</button>
                        <button onClick={() => revisar(j.id, 'rechazado')} className="text-xs bg-danger-bg text-danger hover:bg-danger/15 rounded-lg px-3 py-1.5 font-medium">Rechazar</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
export function SolicitudesPage() {
  const [tab, setTab] = useState<'justificantes' | 'reposicion'>('justificantes')

  return (
    <div className="space-y-4">
      <Pestanas opciones={[{ id: 'justificantes', etiqueta: 'Justificantes' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />
      {tab === 'justificantes' && <TabJustificantes />}
      {tab === 'reposicion' && <TabReposicionSolicitudes />}
    </div>
  )
}
