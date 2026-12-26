import { useState, useEffect } from 'react'
import { Camera, ChevronDown, QrCode } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useCheckIn } from '../../hooks/useCheckIn'
import { QRScanner } from '../../components/QRScanner'
import { Alert } from '../../components/Alert'
import { ResumenReposicion } from '../../components/ResumenReposicion'
import { CuestionarioSalidaModal } from '../../components/CuestionarioSalidaModal'
import { useCuestionarioSalida, type ProductoCuestionario } from '../../hooks/useCuestionarioSalida'
import type { RespuestaCuestionario } from '../../lib/offlineQueue'

type Tipo = 'entrada' | 'salida'

export function FicharPage() {
  const { perfil } = useAuth()
  const { registrarFichaje, procesando, pendientes, actualizarContadorPendientes, sincronizarPendientes } = useCheckIn(perfil?.id)
  const [tipo, setTipo] = useState<Tipo>('entrada')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [exito, setExito] = useState(false)
  const [escaneando, setEscaneando] = useState(false)
  const [codigoManual, setCodigoManual] = useState('')
  const [verManual, setVerManual] = useState(false)
  const [foto, setFoto] = useState<File | null>(null)
  const [cuestionarioPendiente, setCuestionarioPendiente] = useState<{ codigo: string; productos: ProductoCuestionario[] } | null>(null)
  const { obtenerProductos } = useCuestionarioSalida()

  useEffect(() => {
    actualizarContadorPendientes()
    if (navigator.onLine) sincronizarPendientes()
    const handleOnline = () => sincronizarPendientes()
    window.addEventListener('online', handleOnline)
    return () => window.removeEventListener('online', handleOnline)
  }, [actualizarContadorPendientes, sincronizarPendientes])

  const finalizarFichaje = async (codigo: string, cuestionario?: RespuestaCuestionario[]) => {
    const resultado = await registrarFichaje(codigo, tipo, foto, cuestionario)
    setMensaje(resultado.mensaje)
    setExito(resultado.ok)
    setFoto(null)
    return resultado
  }

  // En la salida, si el edificio tiene productos asignados, el cuestionario es obligatorio
  const iniciarFichaje = async (codigo: string) => {
    if (tipo === 'salida') {
      const productos = await obtenerProductos(codigo)
      if (productos.length > 0) {
        setCuestionarioPendiente({ codigo, productos })
        return false
      }
    }
    await finalizarFichaje(codigo)
    return true
  }

  const handleScan = async (codigo: string) => {
    setEscaneando(false)
    await iniciarFichaje(codigo)
  }

  const handleErrorCamara = () => {
    setEscaneando(false)
    setVerManual(true)
    setMensaje('No se pudo abrir la cámara. Revisa el permiso o escribe el código del edificio.')
    setExito(false)
  }

  const handleManual = async () => {
    if (!codigoManual.trim()) return
    if (await iniciarFichaje(codigoManual.trim())) setCodigoManual('')
  }

  const handleEnviarCuestionario = async (respuestas: RespuestaCuestionario[]) => {
    if (!cuestionarioPendiente) return
    const { codigo } = cuestionarioPendiente
    setCuestionarioPendiente(null)
    await finalizarFichaje(codigo, respuestas)
    setCodigoManual('')
  }

  return (
    <div className="max-w-md mx-auto space-y-4">
      {pendientes > 0 && (
        <Alert type="warning">
          {pendientes} fichaje{pendientes > 1 ? 's' : ''} pendiente{pendientes > 1 ? 's' : ''} de sincronizar
        </Alert>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-black/5 p-4 sm:p-5 space-y-4">
        {/* El indicador se desliza para que se vea de un vistazo qué se va a fichar */}
        <div role="group" aria-label="Tipo de fichaje" className="relative grid grid-cols-2 rounded-xl bg-black/5 p-1">
          <span
            aria-hidden="true"
            className={`indicador absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-primary transition-transform duration-200 ease-in-out ${tipo === 'salida' ? 'translate-x-full' : ''}`}
          />
          {(['entrada', 'salida'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tipo === t}
              disabled={procesando}
              onClick={() => { setTipo(t); setMensaje(null) }}
              className={`sin-pulso relative rounded-lg px-3 h-11 font-medium first-letter:uppercase ${tipo === t ? 'text-white' : 'text-ink'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {mensaje && <Alert type={exito ? 'success' : 'error'}>{mensaje}</Alert>}

        {escaneando ? (
          <div className="space-y-2">
            <QRScanner onScan={handleScan} onError={handleErrorCamara} />
            <p className="text-sm text-muted text-center">Apunta al código QR del portal</p>
            <button type="button" onClick={() => setEscaneando(false)} className="w-full h-11 rounded-xl bg-black/5 hover:bg-black/10 text-ink font-medium text-sm">
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => { setMensaje(null); setEscaneando(true) }}
            disabled={procesando}
            className="w-full min-h-16 bg-primary hover:bg-primary-dark text-white font-semibold text-lg rounded-xl px-4 py-3 flex items-center justify-center gap-3"
          >
            <QrCode size={24} aria-hidden="true" className="shrink-0" />
            {procesando ? 'Registrando…' : `Fichar ${tipo}`}
          </button>
        )}

        <label className="pulsable flex items-center gap-2.5 rounded-xl border border-black/10 hover:border-black/25 bg-white px-4 py-2.5 text-sm text-ink cursor-pointer">
          <Camera size={18} aria-hidden="true" className="shrink-0 text-primary" />
          <span className="truncate">{foto ? foto.name : `Añadir foto ${tipo === 'entrada' ? 'de antes' : 'de después'}`}</span>
          <span className="ml-auto shrink-0 text-xs text-muted">{foto ? 'Cambiar' : 'Opcional'}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onClick={(e) => { e.currentTarget.value = '' }}
            onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>

        <div className="border-t border-black/5 pt-2">
          <button type="button" aria-expanded={verManual} onClick={() => setVerManual((v) => !v)} className="sin-pulso w-full h-11 flex items-center justify-between text-sm text-muted hover:text-ink">
            ¿No funciona la cámara?
            <ChevronDown size={16} aria-hidden="true" className={`indicador transition-transform duration-200 ease-out ${verManual ? 'rotate-180' : ''}`} />
          </button>
          {verManual && (
            <form
              onSubmit={(e) => { e.preventDefault(); handleManual() }}
              className="aparecer space-y-2 pt-1"
            >
              <label className="block">
                <span className="text-xs text-muted block mb-1">Código del edificio</span>
                <input type="text" value={codigoManual} onChange={(e) => setCodigoManual(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" enterKeyHint="send" className="w-full border border-black/10 rounded-lg px-3 py-2.5 text-sm" />
              </label>
              <button type="submit" disabled={procesando || !codigoManual.trim()} className="w-full h-11 bg-black/5 hover:bg-black/10 text-ink font-medium rounded-xl text-sm">
                Fichar {tipo} con código
              </button>
            </form>
          )}
        </div>
      </div>

      <ResumenReposicion />

      {cuestionarioPendiente && (
        <CuestionarioSalidaModal
          productos={cuestionarioPendiente.productos}
          onEnviar={handleEnviarCuestionario}
          onCancelar={() => {
            setCuestionarioPendiente(null)
            setMensaje('Salida no registrada: el cuestionario de fin de turno es obligatorio.')
            setExito(false)
          }}
        />
      )}
    </div>
  )
}