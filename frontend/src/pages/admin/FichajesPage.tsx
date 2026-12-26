import { useState } from 'react'
import { Building2, Clock, Navigation, ScanLine, FlaskConical } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useAdminFichajes } from '../../hooks/useAdminFichajes'
import { Skeleton } from '../../components/Skeleton'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionFichajes } from './FichajesReposicion'
import { formatearFechaHora } from '../../lib/formato'

type Filtro = 'todos' | 'pendiente' | 'aprobado' | 'rechazado'

const METODOS: Record<string, string> = { qr_geo: 'QR con GPS', qr_sin_gps: 'QR sin GPS', manual_supervisor: 'Cierre manual' }

function Pill({ etiqueta, valor, activo, color, onClick }: { etiqueta: string; valor: number; activo: boolean; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={activo}
      className={`flex-1 min-w-0 rounded-2xl border p-3 sm:p-4 text-left ${activo ? 'border-primary bg-primary/5 shadow-sm' : 'border-black/5 bg-white hover:border-black/20'}`}
    >
      <p className={`text-xs mb-1 ${color}`}>{etiqueta}</p>
      <p className="font-display font-bold text-2xl text-ink tabular-nums">{valor}</p>
    </button>
  )
}

function TabFichajes() {
  const { perfil } = useAuth()
  const { fichajes, cargando, revisar } = useAdminFichajes(perfil?.id)
  const [filtro, setFiltro] = useState<Filtro>('todos')

  const conteos = {
    pendiente: fichajes.filter((f) => f.estado_revision === 'pendiente').length,
    aprobado: fichajes.filter((f) => f.estado_revision === 'aprobado').length,
    rechazado: fichajes.filter((f) => f.estado_revision === 'rechazado').length,
  }

  const visibles = filtro === 'todos' ? fichajes : fichajes.filter((f) => f.estado_revision === filtro)

  return (
    <div className="space-y-4">
      <div className="flex gap-2 sm:gap-3">
        <Pill etiqueta="Pendientes" valor={conteos.pendiente} activo={filtro === 'pendiente'} color="text-warning" onClick={() => setFiltro(filtro === 'pendiente' ? 'todos' : 'pendiente')} />
        <Pill etiqueta="Aprobados" valor={conteos.aprobado} activo={filtro === 'aprobado'} color="text-success" onClick={() => setFiltro(filtro === 'aprobado' ? 'todos' : 'aprobado')} />
        <Pill etiqueta="Rechazados" valor={conteos.rechazado} activo={filtro === 'rechazado'} color="text-danger" onClick={() => setFiltro(filtro === 'rechazado' ? 'todos' : 'rechazado')} />
      </div>

      {filtro !== 'todos' && (
        <button onClick={() => setFiltro('todos')} className="text-xs text-primary font-medium underline">
          Ver todos ({fichajes.length})
        </button>
      )}

      {cargando && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3">
              <div className="flex justify-between items-start gap-3">
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!cargando && visibles.map((f) => (
        <div
          key={f.id}
          className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3 hover:shadow-md"
         
        >
          <div className="flex justify-between items-start gap-3">
            <div>
              <p className="font-medium text-ink capitalize">
                {f.empleadas?.nombre_completo ?? 'Empleada desconocida'} · {f.tipo}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-muted">
                <span className="flex items-center gap-1">
                  <Building2 size={12} /> {f.ubicaciones_portales?.nombre ?? 'Edificio desconocido'}
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={12} /> {formatearFechaHora(f.fecha_hora_dispositivo)}
                </span>
                <span className="flex items-center gap-1">
                  <ScanLine size={12} /> {METODOS[f.metodo] ?? f.metodo}
                </span>
                {f.distancia_metros !== null && (
                  <span className={`flex items-center gap-1 ${f.dentro_del_radio === false ? 'text-danger font-medium' : ''}`}>
                    <Navigation size={12} /> {Math.round(f.distancia_metros)}m
                  </span>
                )}
              </div>
            </div>
            <InsigniaEstado estado={f.estado_revision} />
          </div>

          {(f.foto_antes_url || f.foto_despues_url) && (
            <div className="flex gap-3">
              {f.foto_antes_url && (
                <div className="space-y-1">
                  <p className="text-xs text-muted">Antes</p>
                  <img src={f.foto_antes_url} alt="Foto de antes" className="w-28 h-28 object-cover rounded-xl border border-black/5" />
                </div>
              )}
              {f.foto_despues_url && (
                <div className="space-y-1">
                  <p className="text-xs text-muted">Después</p>
                  <img src={f.foto_despues_url} alt="Foto de después" className="w-28 h-28 object-cover rounded-xl border border-black/5" />
                </div>
              )}
            </div>
          )}

          {f.tipo === 'salida' && f.cuestionario && (
            <div className="bg-black/[0.02] rounded-xl p-3 space-y-1">
              <p className="text-xs font-medium text-ink flex items-center gap-1.5"><FlaskConical size={12} /> Cuestionario de fin de turno</p>
              {f.cuestionario.filter((it) => it.usado).length === 0 && <p className="text-xs text-muted">Sin productos usados.</p>}
              {f.cuestionario.filter((it) => it.usado).map((it, k) => (
                <p key={k} className="text-xs text-muted">
                  {it.productos?.nombre ?? 'Producto'}: ~{it.cantidad_aprox} {it.productos?.unidad ?? ''}
                </p>
              ))}
            </div>
          )}

          {f.estado_revision === 'pendiente' && (
            <div className="flex gap-2 pt-1">
              <button onClick={() => revisar(f.id, 'aprobado')} className="flex-1 sm:flex-none text-xs bg-success text-white hover:bg-success/90 rounded-lg px-4 py-2 font-medium">
                Aprobar
              </button>
              <button onClick={() => revisar(f.id, 'rechazado')} className="flex-1 sm:flex-none text-xs bg-danger-bg text-danger hover:bg-danger/15 rounded-lg px-4 py-2 font-medium">
                Rechazar
              </button>
            </div>
          )}
        </div>
      ))}

      {!cargando && visibles.length === 0 && (
        <p className="text-sm text-muted">
          {filtro === 'todos' ? 'No hay fichajes todavía.' : `No hay fichajes con estado "${filtro}".`}
        </p>
      )}
    </div>
  )
}
export function FichajesPage() {
  const [tab, setTab] = useState<'fichajes' | 'reposicion'>('fichajes')

  return (
    <div className="space-y-4">
      <Pestanas opciones={[{ id: 'fichajes', etiqueta: 'Fichajes' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />
      {tab === 'fichajes' && <TabFichajes />}
      {tab === 'reposicion' && <TabReposicionFichajes />}
    </div>
  )
}
