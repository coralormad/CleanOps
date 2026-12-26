import { useState } from 'react'
import { Camera, Check, X } from 'lucide-react'
import { useMisEdificiosInspeccion, useChecklistSemanal, type RespuestaEnvio } from '../../hooks/useInspeccionSemanal'
import { lunesDeLaSemana, UMBRAL_CALIDAD } from '../../lib/calidad'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'

interface Marca {
  ok: boolean | null
  foto: File | null
}

export function InspeccionPage() {
  const { edificios, cargando } = useMisEdificiosInspeccion()
  const [elegido, setElegido] = useState<string | null>(null)

  if (cargando) return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  if (edificios.length === 0) return <Alert type="info">No tienes edificios asignados.</Alert>

  const activo = edificios.find((e) => e.id === elegido) ?? edificios[0]

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm text-muted">Una inspección por edificio y semana. Cumplimiento mínimo: {UMBRAL_CALIDAD} %.</p>
      </div>

      {edificios.length > 1 && (
        <select aria-label="Edificio" value={activo.id} onChange={(e) => setElegido(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm bg-white">
          {edificios.map((e) => (
            <option key={e.id} value={e.id}>{e.nombre}</option>
          ))}
        </select>
      )}

      <ChecklistEdificio key={activo.id} ubicacionId={activo.id} nombreEdificio={activo.nombre} />
    </div>
  )
}

function ChecklistEdificio({ ubicacionId, nombreEdificio }: { ubicacionId: string; nombreEdificio: string }) {
  const [semana] = useState(() => lunesDeLaSemana())
  const { checklist, inspeccion, cargando, guardando, guardar } = useChecklistSemanal(ubicacionId, nombreEdificio, semana)
  const [marcas, setMarcas] = useState<Record<string, Marca>>({})
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  if (cargando) return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>

  if (inspeccion) {
    return <Alert type={inspeccion.puntuacion >= UMBRAL_CALIDAD ? 'success' : 'error'}>{nombreEdificio} ya está inspeccionado esta semana: {inspeccion.puntuacion} %.</Alert>
  }
  if (checklist.length === 0) {
    return <Alert type="info">{nombreEdificio} no tiene productos ni ítems de inspección. Pide al admin que los añada.</Alert>
  }

  const marca = (clave: string): Marca => marcas[clave] ?? { ok: null, foto: null }
  const actualizar = (clave: string, cambio: Partial<Marca>) => setMarcas((m) => ({ ...m, [clave]: { ...marca(clave), ...cambio } }))
  const completo = checklist.every((it) => marca(it.clave).ok !== null && (!it.requiereFoto || marca(it.clave).foto))

  const enviar = async () => {
    const envio: RespuestaEnvio[] = checklist.map((it) => ({ clave: it.clave, ok: marca(it.clave).ok === true, foto: marca(it.clave).foto }))
    const r = await guardar(envio)
    setMensaje({ ok: r.ok, texto: r.mensaje })
  }

  return (
    <div className="space-y-3">
      {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        {checklist.map((it) => (
          <div key={it.clave} className="p-4 space-y-2">
            <p className="text-sm text-ink">{it.descripcion}</p>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" aria-pressed={marca(it.clave).ok === true} onClick={() => actualizar(it.clave, { ok: true })} className={`flex items-center gap-1.5 px-4 h-11 rounded-lg text-sm font-medium border ${marca(it.clave).ok === true ? 'bg-success-bg text-success border-success' : 'border-black/10 text-ink'}`}><Check size={16} aria-hidden="true" /> Bien</button>
              <button type="button" aria-pressed={marca(it.clave).ok === false} onClick={() => actualizar(it.clave, { ok: false })} className={`flex items-center gap-1.5 px-4 h-11 rounded-lg text-sm font-medium border ${marca(it.clave).ok === false ? 'bg-danger-bg text-danger border-danger' : 'border-black/10 text-ink'}`}><X size={16} aria-hidden="true" /> Mal</button>
              {it.requiereFoto && (
                <label className="pulsable flex items-center gap-1.5 min-w-0 h-11 px-2 rounded-lg text-sm font-medium text-primary cursor-pointer">
                  <Camera size={16} aria-hidden="true" className="shrink-0" /> <span className="truncate">{marca(it.clave).foto?.name ?? 'Foto obligatoria'}</span>
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => actualizar(it.clave, { foto: e.target.files?.[0] ?? null })} />
                </label>
              )}
            </div>
          </div>
        ))}
      </div>

      <button onClick={enviar} disabled={!completo || guardando} className="w-full h-12 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-medium disabled:opacity-40">
        {guardando ? 'Guardando…' : 'Enviar inspección'}
      </button>
    </div>
  )
}
