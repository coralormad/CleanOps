import { useEffect, useMemo, useState } from 'react'
import { MapPin, AlertTriangle, RefreshCw } from 'lucide-react'
import { useEmpleadasEnVivo, type EmpleadaEnVivo } from '../../hooks/useEmpleadasEnVivo'
import { Skeleton } from '../../components/Skeleton'
import { NumeroAnimado } from '../../components/NumeroAnimado'
import { iniciales } from '../../lib/formato'

function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return ahora
}

function formatearDuracion(desde: string, ahora: number): string {
  const min = Math.max(0, Math.floor((ahora - new Date(desde).getTime()) / 60_000))
  const h = Math.floor(min / 60)
  return h > 0 ? `${h}h ${String(min % 60).padStart(2, '0')}m` : `${min}m`
}

function TarjetaEmpleada({ e, ahora }: { e: EmpleadaEnVivo; ahora: number }) {
  const presente = e.estado === 'presente'
  const fuera = e.dentroDelRadio === false
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <div
            className={`w-11 h-11 rounded-full text-sm font-semibold flex items-center justify-center ${
              presente ? 'bg-primary text-white' : 'bg-black/5 text-muted'
            }`}
          >
            {iniciales(e.nombre)}
          </div>
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
              presente ? 'bg-success' : 'bg-muted'
            }`}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-sm text-ink truncate">{e.nombre}</p>
          <p className="text-xs text-muted truncate">
            {presente ? `Fichada hace ${formatearDuracion(e.desde!, ahora)}` : 'Sin fichar'}
          </p>
        </div>
      </div>

      {presente && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 bg-black/5 rounded-full px-2.5 py-1 text-ink">
            <MapPin size={12} /> {e.portal ?? 'Sin portal'}
          </span>
          {fuera && (
            <span className="inline-flex items-center gap-1 bg-warning-bg text-warning rounded-full px-2.5 py-1">
              <AlertTriangle size={12} /> Fuera de radio{e.distanciaMetros != null && ` · ${Math.round(e.distanciaMetros)} m`}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export function EnVivoPage() {
  const { empleadas, cargando, actualizadoEn, recargar } = useEmpleadasEnVivo()
  const ahora = useAhora()

  const { presentes, ausentes, fueraDeRadio } = useMemo(() => {
    const p = empleadas.filter((e) => e.estado === 'presente')
    return {
      presentes: p.sort((a, b) => new Date(a.desde!).getTime() - new Date(b.desde!).getTime()),
      ausentes: empleadas.filter((e) => e.estado === 'fuera'),
      fueraDeRadio: p.filter((e) => e.dentroDelRadio === false).length,
    }
  }, [empleadas])

  return (
    <div className="space-y-6">
      <section className="glass-oscuro rounded-2xl p-5 sm:p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm text-white/75">
            <span className="w-2 h-2 rounded-full bg-emerald-300" /> En directo
            {actualizadoEn && ` · actualizado ${actualizadoEn.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`}
          </p>
          <p className="font-display font-extrabold text-4xl mt-1 tabular-nums">
            <NumeroAnimado valor={presentes.length} />
            <span className="text-white/75 text-xl"> / {empleadas.length} trabajando ahora</span>
          </p>
          {fueraDeRadio > 0 && (
            <p className="text-sm text-amber-200 mt-1 flex items-center gap-1">
              <AlertTriangle size={14} /> {fueraDeRadio} fuera del radio del portal
            </p>
          )}
        </div>
        <button
          onClick={recargar}
          className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-4 py-2 text-sm font-medium"
        >
          <RefreshCw size={16} /> Actualizar
        </button>
      </section>

      {cargando ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="glass rounded-2xl p-4"><Skeleton className="h-11 w-full" /></div>
          ))}
        </div>
      ) : (
        <>
          <div>
            <h3 className="font-display font-bold text-ink mb-3">Trabajando ahora ({presentes.length})</h3>
            {presentes.length === 0 ? (
              <p className="glass rounded-2xl p-6 text-sm text-muted">Nadie ha fichado entrada todavía.</p>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {presentes.map((e) => <TarjetaEmpleada key={e.id} e={e} ahora={ahora} />)}
              </div>
            )}
          </div>

          {ausentes.length > 0 && (
            <div>
              <h3 className="font-display font-bold text-ink mb-3">Sin fichar ({ausentes.length})</h3>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {ausentes.map((e) => <TarjetaEmpleada key={e.id} e={e} ahora={ahora} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
