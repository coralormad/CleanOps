import { useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useMisTurnos } from '../../hooks/useMisTurnos'
import { ExternalLink, MapPin, Clock } from 'lucide-react'
import { Skeleton } from '../../components/Skeleton'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionHorario } from './HorarioReposicion'

const DIAS_SEMANA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

// 1 = lunes ... 7 = domingo, igual que turnos.dia_semana
const HOY = () => new Date().getDay() || 7

function EtiquetaHoy() {
  return <span className="text-xs font-medium font-sans bg-primary text-white rounded-full px-2 py-0.5">Hoy</span>
}

function TabTurnos() {
  const [hoy] = useState(HOY)
  const { perfil } = useAuth()
  const { turnos, cargando } = useMisTurnos(perfil?.id)

  if (cargando) {
    return (
      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    )
  }

  if (turnos.length === 0) {
    return <p className="text-sm text-muted">No tienes turnos asignados todavía.</p>
  }

  return (
    <>
      {/* Vista movil: tarjetas apiladas, sin scroll horizontal */}
      <div className="sm:hidden space-y-3">
        {turnos.map((t) => {
          const ubicacion = t.ubicaciones_portales
          const enlaceMapa = ubicacion ? 'https://www.google.com/maps/dir/?api=1&destination=' + ubicacion.latitud + ',' + ubicacion.longitud : null

          return (
            <div key={t.id} className={`bg-white border rounded-2xl shadow-sm p-4 space-y-1.5 ${t.dia_semana === hoy ? 'border-primary/40' : 'border-black/5'}`}>
              <p className="font-display font-bold text-ink flex items-center gap-2">{DIAS_SEMANA[t.dia_semana]} {t.dia_semana === hoy && <EtiquetaHoy />}</p>
              <p className="text-sm text-ink tabular-nums flex items-center gap-1.5">
                <Clock size={13} /> {t.hora_inicio.slice(0, 5)} - {t.hora_fin.slice(0, 5)}
              </p>
              <p className="text-sm text-ink flex items-center gap-1.5">
                <MapPin size={13} /> {ubicacion?.nombre ?? 'Edificio'}
              </p>
              {ubicacion?.direccion && <p className="text-xs text-muted pl-5">{ubicacion.direccion}</p>}
              {enlaceMapa && (
                <a href={enlaceMapa} target="_blank" rel="noopener noreferrer" className="pulsable -mb-2 text-primary font-medium text-sm inline-flex items-center gap-1.5 py-2">
                  Cómo llegar <ExternalLink size={12} />
                </a>
              )}
            </div>
          )
        })}
      </div>

      {/* Vista tablet/escritorio: tabla de columnas */}
      <div className="hidden sm:block bg-white border border-black/5 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black/5 bg-black/[0.02]">
                <th className="text-left font-medium text-muted px-4 py-3">Día</th>
                <th className="text-left font-medium text-muted px-4 py-3">Horario</th>
                <th className="text-left font-medium text-muted px-4 py-3">Edificio</th>
                <th className="text-left font-medium text-muted px-4 py-3">Dirección</th>
                <th className="text-left font-medium text-muted px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {turnos.map((t) => {
                const ubicacion = t.ubicaciones_portales
                const enlaceMapa = ubicacion ? 'https://www.google.com/maps/dir/?api=1&destination=' + ubicacion.latitud + ',' + ubicacion.longitud : null

                return (
                  <tr key={t.id} className="transition-colors hover:bg-black/[0.02]">
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap"><span className="inline-flex items-center gap-2">{DIAS_SEMANA[t.dia_semana]} {t.dia_semana === hoy && <EtiquetaHoy />}</span></td>
                    <td className="px-4 py-3 text-ink whitespace-nowrap">{t.hora_inicio.slice(0, 5)} - {t.hora_fin.slice(0, 5)}</td>
                    <td className="px-4 py-3 text-ink">{ubicacion?.nombre ?? 'Edificio'}</td>
                    <td className="px-4 py-3 text-muted">{ubicacion?.direccion ?? '-'}</td>
                    <td className="px-4 py-3">
                      {enlaceMapa && (
                        <a href={enlaceMapa} target="_blank" rel="noopener noreferrer" className="text-primary font-medium text-xs flex items-center gap-1 whitespace-nowrap">
                          Ir <ExternalLink size={12} />
                        </a>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

export function HorarioPage() {
  const [tab, setTab] = useState<'turnos' | 'reposicion'>('turnos')

  return (
    <div className="space-y-4">
      <Pestanas opciones={[{ id: 'turnos', etiqueta: 'Turnos' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />
      {tab === 'turnos' && <TabTurnos />}
      {tab === 'reposicion' && <TabReposicionHorario />}
    </div>
  )
}
