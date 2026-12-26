import { useState } from 'react'
import { Building2, Clock } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useMisFichajes } from '../../hooks/useMisFichajes'
import { useUbicaciones } from '../../hooks/useUbicaciones'
import { Skeleton } from '../../components/Skeleton'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionHistorial } from './HistorialReposicion'
import { formatearFechaHora } from '../../lib/formato'

function TabFichajes({ empleadaId, desde, hasta, ubicacionId }: { empleadaId: string | undefined; desde: string; hasta: string; ubicacionId: string }) {
  const { fichajes, cargando } = useMisFichajes(empleadaId, {
    desde: desde ? desde + 'T00:00:00' : undefined,
    hasta: hasta ? hasta + 'T23:59:59' : undefined,
    ubicacionId: ubicacionId || undefined,
  })

  return (
    <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        {cargando && (
          <div className="p-5 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        )}

        {!cargando && fichajes.map((f) => (
          <div key={f.id} className="flex items-center justify-between px-5 py-3.5 gap-3 hover:bg-black/[0.02]">
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink capitalize">{f.tipo}</p>
              <div className="flex flex-col sm:flex-row sm:gap-3 gap-0.5 text-xs text-muted mt-0.5">
                <span className="flex items-center gap-1"><Building2 size={12} className="shrink-0" /> {f.ubicaciones_portales?.nombre ?? 'Edificio'}</span>
                <span className="flex items-center gap-1"><Clock size={12} className="shrink-0" /> {formatearFechaHora(f.fecha_hora_dispositivo)}</span>
              </div>
            </div>
            <InsigniaEstado estado={f.estado_revision} />
          </div>
        ))}
        {!cargando && fichajes.length === 0 && <p className="text-sm text-muted p-5">No hay fichajes con estos filtros.</p>}
      </div>
  )
}

export function HistorialPage() {
  const { perfil } = useAuth()
  const { ubicaciones } = useUbicaciones()
  const [tab, setTab] = useState<'fichajes' | 'reposicion'>('fichajes')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [ubicacionId, setUbicacionId] = useState('')

  return (
    <div className="space-y-4">
      <Pestanas opciones={[{ id: 'fichajes', etiqueta: 'Fichajes' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block">
          <span className="text-xs text-muted block mb-1">Desde</span>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs text-muted block mb-1">Hasta</span>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs text-muted block mb-1">Edificio</span>
          <select value={ubicacionId} onChange={(e) => setUbicacionId(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm">
            <option value="">Todos</option>
            {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </label>
      </div>

      {tab === 'fichajes' && <TabFichajes empleadaId={perfil?.id} desde={desde} hasta={hasta} ubicacionId={ubicacionId} />}
      {tab === 'reposicion' && (
        <TabReposicionHistorial
          empleadaId={perfil?.id}
          nombreEmpleada={perfil?.nombreCompleto}
          desde={desde}
          hasta={hasta}
          ubicacionId={ubicacionId}
          nombreUbicacion={ubicaciones.find((u) => u.id === ubicacionId)?.nombre}
        />
      )}
    </div>
  )
}
