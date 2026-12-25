import { useEffect, useState, type CSSProperties } from 'react'
import { Users, UserCheck, Clock, ClipboardCheck } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts'
import { useAdminDashboard } from '../../hooks/useAdminDashboard'
import { useFichajesPorDia } from '../../hooks/useFichajesPorDia'
import { useAuth } from '../../hooks/useAuth'
import { Skeleton } from '../../components/Skeleton'
import { NumeroAnimado } from '../../components/NumeroAnimado'
import { TarjetaLuz } from '../../components/TarjetaLuz'
import { DashboardReposicion } from './DashboardReposicion'

function saludo(hora: number): string {
  if (hora < 6) return 'Buenas noches'
  if (hora < 13) return 'Buenos días'
  if (hora < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

function useAhora() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

function Anillo({ porcentaje }: { porcentaje: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 128 128" className="w-32 h-32 -rotate-90" aria-hidden="true">
      <circle cx="64" cy="64" r={r} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="10" />
      <circle
        cx="64"
        cy="64"
        r={r}
        fill="none"
        stroke="url(#grad-anillo)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - porcentaje / 100)}
        style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.2, 0.8, 0.2, 1)' }}
      />
      <defs>
        <linearGradient id="grad-anillo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7CF2FF" />
          <stop offset="100%" stopColor="#B8A9FF" />
        </linearGradient>
      </defs>
    </svg>
  )
}

interface TarjetaProps {
  etiqueta: string
  valor: number
  cargando: boolean
  icono: typeof Users
  color: string
  indice: number
}

function Tarjeta({ etiqueta, valor, cargando, icono: Icono, color, indice }: TarjetaProps) {
  const estilo = { '--i': indice + 1 } as CSSProperties
  if (cargando) {
    return (
      <div className="glass rounded-3xl p-5 entrar" style={estilo}>
        <Skeleton className="h-10 w-10 mb-4 rounded-2xl" />
        <Skeleton className="h-3 w-24 mb-2" />
        <Skeleton className="h-8 w-16" />
      </div>
    )
  }
  return (
    <TarjetaLuz className="p-5 entrar transition-transform duration-300 hover:-translate-y-1" style={estilo}>
      <div
        className="w-10 h-10 rounded-2xl flex items-center justify-center mb-4 text-white shadow-lg"
        style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}
      >
        <Icono size={20} />
      </div>
      <p className="text-xs text-muted mb-1">{etiqueta}</p>
      <p className="font-display font-extrabold text-3xl text-ink tabular-nums">
        <NumeroAnimado valor={valor} />
      </p>
    </TarjetaLuz>
  )
}

export function DashboardPage() {
  const [tab, setTab] = useState<'general' | 'reposicion'>('general')
  const { stats, cargando } = useAdminDashboard()
  const { datos, cargando: cargandoChart } = useFichajesPorDia()
  const { perfil } = useAuth()
  const ahora = useAhora()

  const nombre = perfil?.nombreCompleto?.split(' ')[0] ?? ''
  const presentes = stats?.presentes ?? 0
  const total = stats?.totalEmpleadas ?? 0
  const porcentaje = total > 0 ? Math.round((presentes / total) * 100) : 0

  return (
    <div className="space-y-6">
      <section className="glass-oscuro luz rounded-3xl p-6 lg:p-8 text-white entrar flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="flex items-center gap-2 text-sm text-white/70 capitalize">
            <span className="punto-vivo w-2 h-2 rounded-full bg-emerald-300" />
            En directo ·{' '}
            {ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h2 className="font-display font-extrabold text-3xl lg:text-4xl mt-2">
            {saludo(ahora.getHours())}
            {nombre && `, ${nombre}`}
          </h2>
          <p className="font-display font-bold text-5xl lg:text-6xl tabular-nums mt-3 tracking-tight">
            {ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="relative">
            <Anillo porcentaje={cargando ? 0 : porcentaje} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display font-extrabold text-3xl tabular-nums">
                <NumeroAnimado valor={porcentaje} />%
              </span>
            </div>
          </div>
          <div>
            <p className="text-sm text-white/70">Plantilla activa</p>
            <p className="font-display font-bold text-2xl tabular-nums">
              {presentes} <span className="text-white/60 text-lg">/ {total}</span>
            </p>
            <p className="text-xs text-white/60">empleadas presentes ahora</p>
          </div>
        </div>
      </section>

      <div className="flex gap-2 border-b border-black/5">
        {([['general', 'General'], ['reposicion', 'Reposición']] as const).map(([id, etiqueta]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === id ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>
            {etiqueta}
          </button>
        ))}
      </div>

      {tab === 'reposicion' && <DashboardReposicion />}

      {tab === 'general' && (
        <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tarjeta indice={1} icono={UserCheck} color="#2BB5C4" etiqueta="Presentes ahora" valor={presentes} cargando={cargando} />
        <Tarjeta indice={2} icono={Users} color="#7C6BF0" etiqueta="Total empleadas" valor={total} cargando={cargando} />
        <Tarjeta indice={3} icono={Clock} color="#3B82F6" etiqueta="Fichajes hoy" valor={stats?.totalFichajesHoy ?? 0} cargando={cargando} />
        <Tarjeta indice={4} icono={ClipboardCheck} color="#F59E0B" etiqueta="Pendientes de revision" valor={stats?.pendientesRevision ?? 0} cargando={cargando} />
      </div>

      <TarjetaLuz className="p-6 entrar" style={{ '--i': 5 } as CSSProperties}>
        <h3 className="font-display font-bold text-ink text-sm mb-4">Fichajes de los ultimos 7 dias</h3>
        {cargandoChart ? (
          <Skeleton className="h-56 w-full" />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={datos}>
              <defs>
                <linearGradient id="grad-barras" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2BB5C4" />
                  <stop offset="100%" stopColor="#7C6BF0" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(30 75 95 / 0.12)" />
              <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#6B7680' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B7680' }} axisLine={false} tickLine={false} width={28} />
              <Tooltip
                cursor={{ fill: 'rgba(124,107,240,0.08)' }}
                contentStyle={{
                  borderRadius: 16,
                  border: '1px solid rgba(255,255,255,0.7)',
                  background: 'rgba(255,255,255,0.75)',
                  backdropFilter: 'blur(12px)',
                  boxShadow: '0 8px 24px rgba(30,75,95,0.15)',
                  fontSize: 13,
                }}
              />
              <Bar dataKey="total" name="Fichajes" fill="url(#grad-barras)" radius={[10, 10, 4, 4]} animationDuration={1100} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </TarjetaLuz>

      <p className="text-xs text-muted">
        "Presentes ahora" se calcula por el ultimo fichaje del dia de cada empleada: si es una entrada
        sin salida registrada todavia, se cuenta como presente.
      </p>
        </>
      )}
    </div>
  )
}
