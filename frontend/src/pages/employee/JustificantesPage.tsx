import { useState, type FormEvent } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useMisJustificantes, type TipoJustificante } from '../../hooks/useMisJustificantes'
import { Skeleton } from '../../components/Skeleton'
import { Alert } from '../../components/Alert'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionJustificantes } from './JustificantesReposicion'
import { BotonConfirmar } from '../../components/BotonConfirmar'
import { formatearDia } from '../../lib/formato'

const TIPOS: { value: TipoJustificante; label: string }[] = [
  { value: 'vacaciones', label: 'Vacaciones' },
  { value: 'baja_medica', label: 'Baja médica' },
  { value: 'asuntos_propios', label: 'Asuntos propios' },
  { value: 'otro', label: 'Otro' },
]

function TabJustificantes() {
  const { perfil } = useAuth()
  const { justificantes, cargando, guardando, crear, cancelar } = useMisJustificantes(perfil?.id, perfil?.nombreCompleto)

  const [tipo, setTipo] = useState<TipoJustificante>('vacaciones')
  const [fechaInicio, setFechaInicio] = useState('')
  const [fechaFin, setFechaFin] = useState('')
  const [motivo, setMotivo] = useState('')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMensaje(null)

    if (!fechaInicio || !fechaFin) {
      setError('Selecciona la fecha de inicio y de fin.')
      return
    }

    if (fechaFin < fechaInicio) {
      setError('La fecha de fin no puede ser anterior a la de inicio.')
      return
    }

    const resultado = await crear({ tipo, fechaInicio, fechaFin, motivo })

    if (!resultado.ok) {
      setError(resultado.mensaje)
      return
    }

    setMensaje(resultado.mensaje)
    setFechaInicio('')
    setFechaFin('')
    setMotivo('')
  }

  return (
    <div className="space-y-4 max-w-lg">
      <form onSubmit={handleSubmit} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
        <h3 className="font-display font-bold text-ink text-sm">Enviar justificante</h3>

        <label className="block">
          <span className="text-xs text-muted block mb-1">Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoJustificante)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm">
            {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-muted block mb-1">Desde</span>
            <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" required />
          </label>
          <label className="block">
            <span className="text-xs text-muted block mb-1">Hasta</span>
            <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" required />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-muted block mb-1">Motivo (opcional)</span>
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm resize-none " />
        </label>

        {error && <Alert type="error">{error}</Alert>}
        {mensaje && <Alert type="success">{mensaje}</Alert>}

        <button type="submit" disabled={guardando} className="w-full sm:w-auto bg-primary hover:bg-primary-dark text-white font-medium rounded-lg px-5 py-2.5 text-sm">
          {guardando ? 'Enviando...' : 'Enviar justificante'}
        </button>
      </form>

      <div>
        <h3 className="font-display font-bold text-ink text-sm mb-2">Mis justificantes</h3>
        <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
          {cargando && (
            <div className="p-5 space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
              ))}
            </div>
          )}
          {!cargando && justificantes.map((j) => (
            <div key={j.id} className="flex items-center justify-between px-5 py-3.5 gap-3 hover:bg-black/[0.02]">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink first-letter:uppercase">{j.tipo.replace('_', ' ')}</p>
                <p className="text-xs text-muted">{formatearDia(j.fecha_inicio)} – {formatearDia(j.fecha_fin)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <InsigniaEstado estado={j.estado} />
                {j.estado === 'pendiente' && (
                  <BotonConfirmar onConfirmar={() => cancelar(j.id)} pregunta="¿Seguro?" className="px-2 py-1">Cancelar</BotonConfirmar>
                )}
              </div>
            </div>
          ))}
          {!cargando && justificantes.length === 0 && <p className="text-sm text-muted p-5">No has enviado ningún justificante todavía.</p>}
        </div>
      </div>
    </div>
  )
}
export function JustificantesPage() {
  const [tab, setTab] = useState<'justificantes' | 'reposicion'>('justificantes')

  return (
    <div className="space-y-4">
      <Pestanas opciones={[{ id: 'justificantes', etiqueta: 'Justificantes' }, { id: 'reposicion', etiqueta: 'Reposición' }]} activa={tab} onCambiar={setTab} />
      {tab === 'justificantes' && <TabJustificantes />}
      {tab === 'reposicion' && <TabReposicionJustificantes />}
    </div>
  )
}
