import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, ClipboardCheck, PackagePlus } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts'
import { useAdminDashboard } from '../../hooks/useAdminDashboard'
import { useFichajesPorDia } from '../../hooks/useFichajesPorDia'
import { useAuth } from '../../hooks/useAuth'
import { Indicador } from '../../components/Indicador'
import { NumeroAnimado } from '../../components/NumeroAnimado'
import { Pestanas } from '../../components/Pestanas'
import { Skeleton } from '../../components/Skeleton'
import { DashboardReposicion } from './DashboardReposicion'

function saludo(hora: number): string {
  if (hora < 6) return 'Buenas noches'
  if (hora < 13) return 'Buenos días'
  if (hora < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

const mayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

interface CabeceraProps {
  nombre: string
  presentes: number
  total: number
  fichajesHoy: number
  cargando: boolean
}

// Componente propio para que el reloj no repinte el gráfico ni el resto del panel
function Cabecera({ nombre, presentes, total, fichajesHoy, cargando }: CabeceraProps) {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 10_000)
    return () => clearInterval(id)
  }, [])

  const porcentaje = total > 0 ? Math.min(Math.round((presentes / total) * 100), 100) : 0

  return (
    <section className="glass-oscuro rounded-2xl p-5 sm:p-6 lg:p-8 text-white flex flex-col md:flex-row md:items-end justify-between gap-6">
      <div className="min-w-0">
        <p className="text-sm text-white/75">
          {mayuscula(ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}
          {' · '}
          <span className="tabular-nums">{ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
        </p>
        <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-4xl mt-1 text-balance break-words">
          {saludo(ahora.getHours())}
          {nombre && `, ${nombre}`}
        </h2>
      </div>

      <Link to="/admin/en-vivo" className="pulsable block md:w-80 shrink-0 rounded-xl bg-white/10 hover:bg-white/15 p-4 focus-visible:outline-white">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display font-extrabold text-3xl tabular-nums">
            {cargando ? '–' : <NumeroAnimado valor={presentes} />}
            <span className="text-base font-semibold text-white/75"> de {cargando ? '–' : total}</span>
          </p>
          <p className="text-sm text-white/85">trabajando ahora</p>
        </div>
        <div className="h-1.5 rounded-full bg-white/20 mt-3 overflow-hidden" aria-hidden="true">
          <div className="indicador h-full w-full rounded-full bg-accent transition-transform duration-300 ease-out" style={{ transform: `translateX(${porcentaje - 100}%)` }} />
        </div>
        <p className="text-xs text-white/75 mt-2 tabular-nums">
          {cargando ? 'Cargando…' : `${fichajesHoy} ${fichajesHoy === 1 ? 'fichaje' : 'fichajes'} hoy`}
        </p>
      </Link>
    </section>
  )
}

const detallePendiente = (n: number | null | undefined) =>
  n == null ? 'No se pudo consultar' : n === 0 ? 'Todo al día' : 'Revisar'

export function DashboardPage() {
  const [tab, setTab] = useState<'general' | 'reposicion'>('general')
  const { stats, cargando } = useAdminDashboard()
  const { datos, cargando: cargandoChart } = useFichajesPorDia()
  const { perfil } = useAuth()

  const pendientes = [
    { etiqueta: 'Fichajes por revisar', valor: stats?.pendientesRevision, icono: ClipboardCheck, enlace: '/admin/fichajes' },
    { etiqueta: 'Justificantes por aprobar', valor: stats?.justificantesPendientes, icono: CalendarClock, enlace: '/admin/solicitudes' },
    { etiqueta: 'Reposición por aprobar', valor: stats?.reposicionesPendientes, icono: PackagePlus, enlace: '/admin/reposicion' },
  ]

  return (
    <div className="space-y-6">
      <Cabecera
        nombre={perfil?.nombreCompleto?.split(' ')[0] ?? ''}
        presentes={stats?.presentes ?? 0}
        total={stats?.totalEmpleadas ?? 0}
        fichajesHoy={stats?.totalFichajesHoy ?? 0}
        cargando={cargando}
      />

      <Pestanas opciones={[{ id: 'general', etiqueta: 'General' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />

      {tab === 'reposicion' && <DashboardReposicion />}

      {tab === 'general' && (
        <>
          <section>
            <h3 className="font-display font-bold text-ink mb-3">Necesita tu atención</h3>
            <div className="grid sm:grid-cols-3 gap-2 sm:gap-4">
              {pendientes.map((p) => (
                <Indicador
                  key={p.enlace}
                  filaEnMovil
                  etiqueta={p.etiqueta}
                  icono={p.icono}
                  enlace={p.enlace}
                  valor={p.valor ?? '–'}
                  cargando={cargando}
                  atencion={!!p.valor}
                  detalle={cargando ? 'Cargando…' : detallePendiente(p.valor)}
                />
              ))}
            </div>
          </section>

          <section className="glass rounded-2xl p-4 sm:p-6">
            <h3 className="font-display font-bold text-ink mb-4">Fichajes de los últimos 7 días</h3>
            {cargandoChart ? (
              <Skeleton className="h-60 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={datos}>
                  <CartesianGrid vertical={false} stroke="rgb(30 75 95 / 0.1)" />
                  <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#53606A' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#53606A' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    cursor={{ fill: 'rgb(30 75 95 / 0.06)' }}
                    contentStyle={{ borderRadius: 12, border: '1px solid rgb(0 0 0 / 0.08)', background: '#fff', boxShadow: '0 8px 24px rgb(30 75 95 / 0.12)', fontSize: 13 }}
                  />
                  <Bar dataKey="total" name="Fichajes" fill="#1E4B5F" radius={[6, 6, 0, 0]} maxBarSize={56} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
            <p className="text-xs text-muted mt-4">
              «Trabajando ahora» cuenta a quien ha fichado entrada hoy y todavía no ha fichado la salida.
            </p>
          </section>
        </>
      )}
    </div>
  )
}
