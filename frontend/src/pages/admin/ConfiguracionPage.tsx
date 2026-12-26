import { useState, type FormEvent } from 'react'
import { Settings, MapPin, Copy, Check, Trash2, Clock, Package } from 'lucide-react'
import { useUbicaciones, type Ubicacion } from '../../hooks/useUbicaciones'
import { useTurnos } from '../../hooks/useTurnos'
import { useEmpleadas } from '../../hooks/useEmpleadas'
import { DireccionBuscador } from '../../components/DireccionBuscador'
import { Skeleton } from '../../components/Skeleton'
import { Alert } from '../../components/Alert'
import { ProductosEdificioModal } from '../../components/ProductosEdificioModal'
import SelectorDias from '../../components/SelectorDias'
import { Pestanas } from '../../components/Pestanas'
import { TabReposicionConfiguracion } from './ConfiguracionReposicion'
import { TabAccesosCliente } from './ConfiguracionClientes'
import { BotonConfirmar } from '../../components/BotonConfirmar'

type Tab = 'ubicaciones' | 'turnos' | 'reposicion' | 'clientes'

const DIAS_SEMANA = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

interface FormUbicacionProps {
  crear: ReturnType<typeof useUbicaciones>['crear']
  guardando: boolean
  onCreada: (mensaje: string) => void
}

function FormNuevaUbicacion({ crear, guardando, onCreada }: FormUbicacionProps) {
  const [nombre, setNombre] = useState('')
  const [direccion, setDireccion] = useState('')
  const [latitud, setLatitud] = useState<number | null>(null)
  const [longitud, setLongitud] = useState<number | null>(null)
  const [radio, setRadio] = useState('75')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const rad = parseInt(radio, 10)

    if (!nombre.trim() || latitud === null || longitud === null || isNaN(rad)) {
      setError('Escribe un nombre, busca y selecciona una dirección, y revisa el radio.')
      return
    }

    const resultado = await crear({ nombre: nombre.trim(), direccion, latitud, longitud, radio_geofence_metros: rad })

    if (!resultado.ok) {
      setError(resultado.mensaje)
      return
    }

    onCreada(resultado.mensaje)
    setNombre('')
    setDireccion('')
    setLatitud(null)
    setLongitud(null)
    setRadio('75')
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 className="font-display font-bold text-ink text-sm">Añadir nueva ubicación</h3>

      <input type="text" placeholder="Nombre del edificio (interno, para identificarlo)" value={nombre} onChange={(e) => setNombre(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" required />

      <DireccionBuscador onSeleccionar={(dir, lat, lon) => { setDireccion(dir); setLatitud(lat || null); setLongitud(lon || null) }} />

      <label className="block">
        <span className="text-xs text-muted block mb-1">Radio de tolerancia GPS (metros)</span>
        <input type="number" value={radio} onChange={(e) => setRadio(e.target.value)} className="w-32 border border-black/10 rounded-lg px-3 py-2 text-sm" />
      </label>

      {error && <Alert type="error">{error}</Alert>}

      <button type="submit" disabled={guardando} className="bg-primary hover:bg-primary-dark text-white font-medium rounded-lg px-4 py-2 text-sm">
        {guardando ? 'Creando...' : 'Crear ubicación'}
      </button>

      <p className="text-xs text-muted">El código QR se genera solo. Cópialo de la lista de abajo y pégalo en un generador de QR externo para imprimirlo.</p>
    </form>
  )
}

function FilaUbicacion({ ubicacion }: { ubicacion: Ubicacion }) {
  const [copiado, setCopiado] = useState(false)
  const [verProductos, setVerProductos] = useState(false)

  const copiar = async () => {
    await navigator.clipboard.writeText(ubicacion.codigo_qr)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1500)
  }

  return (
    <div className="flex flex-wrap items-center gap-2 px-5 py-3.5">
      <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
        <p className="text-sm font-medium text-ink truncate">{ubicacion.nombre}</p>
        <p className="text-xs text-muted truncate">{ubicacion.direccion || 'Sin dirección'} - radio {ubicacion.radio_geofence_metros}m</p>
      </div>
      <button onClick={() => setVerProductos(true)} className="shrink-0 flex items-center gap-1.5 text-xs bg-black/5 hover:bg-black/10 rounded-lg px-3 py-1.5">
        <Package size={13} /> Productos
      </button>
      {verProductos && <ProductosEdificioModal ubicacionId={ubicacion.id} nombreEdificio={ubicacion.nombre} onCerrar={() => setVerProductos(false)} />}
      <button onClick={copiar} className="shrink-0 flex items-center gap-1.5 text-xs bg-black/5 hover:bg-black/10 rounded-lg px-3 py-1.5 font-mono">
        {copiado ? <Check size={13} className="text-success" /> : <Copy size={13} />}
        {ubicacion.codigo_qr}
      </button>
    </div>
  )
}

function TabUbicaciones() {
  const { ubicaciones, cargando, guardando, crear } = useUbicaciones()
  const [mensaje, setMensaje] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      {mensaje && <Alert type="success">{mensaje}</Alert>}

      <FormNuevaUbicacion crear={crear} guardando={guardando} onCreada={setMensaje} />

      <div>
        <h3 className="font-display font-bold text-ink text-sm mb-2">Ubicaciones existentes</h3>
        <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
          {cargando && (
            <div className="p-5 space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-6 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          )}
          {!cargando && ubicaciones.map((u) => <FilaUbicacion key={u.id} ubicacion={u} />)}
          {!cargando && ubicaciones.length === 0 && <p className="text-sm text-muted p-5">No hay ubicaciones registradas todavía.</p>}
        </div>
      </div>
    </div>
  )
}

function FormNuevoTurno({ crear, guardando, onCreado }: { crear: ReturnType<typeof useTurnos>['crear']; guardando: boolean; onCreado: (mensaje: string) => void }) {
  const { empleadas } = useEmpleadas()
  const { ubicaciones } = useUbicaciones()
  const [empleadaId, setEmpleadaId] = useState('')
  const [ubicacionId, setUbicacionId] = useState('')
  const [diasSemana, setDiasSemana] = useState<number[]>([1])
  const [horaInicio, setHoraInicio] = useState('09:00')
  const [horaFin, setHoraFin] = useState('11:00')
  const [error, setError] = useState<string | null>(null)

  const empleadasActivas = empleadas.filter((e) => e.rol === 'empleada' && e.activo)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!empleadaId || !ubicacionId) {
      setError('Selecciona una empleada y una ubicación.')
      return
    }

    if (diasSemana.length === 0) {
      setError('Selecciona al menos un día.')
      return
    }

    if (horaFin <= horaInicio) {
      setError('La hora de fin debe ser posterior a la hora de inicio.')
      return
    }

    const resultado = await crear({ empleadaId, ubicacionId, diasSemana, horaInicio, horaFin })

    if (!resultado.ok) {
      setError(resultado.mensaje)
      return
    }

    onCreado(resultado.mensaje)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
      <h3 className="font-display font-bold text-ink text-sm">Asignar nuevo turno</h3>

      <select value={empleadaId} onChange={(e) => setEmpleadaId(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" required>
        <option value="">Selecciona una empleada</option>
        {empleadasActivas.map((emp) => <option key={emp.id} value={emp.id}>{emp.nombre_completo}</option>)}
      </select>

      <select value={ubicacionId} onChange={(e) => setUbicacionId(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" required>
        <option value="">Selecciona un edificio</option>
        {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
      </select>

      <SelectorDias seleccionados={diasSemana} onChange={setDiasSemana} />

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs text-muted block mb-1">Hora de inicio</span>
          <input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
        </label>
        <label className="block">
          <span className="text-xs text-muted block mb-1">Hora de fin</span>
          <input type="time" value={horaFin} onChange={(e) => setHoraFin(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
        </label>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <button type="submit" disabled={guardando} className="bg-primary hover:bg-primary-dark text-white font-medium rounded-lg px-4 py-2 text-sm">
        {guardando ? 'Guardando...' : 'Asignar turno'}
      </button>
    </form>
  )
}

function TabTurnos() {
  const { turnos, cargando, guardando, crear, eliminar } = useTurnos()
  const [mensaje, setMensaje] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      {mensaje && <Alert type="success">{mensaje}</Alert>}

      <FormNuevoTurno crear={crear} guardando={guardando} onCreado={setMensaje} />

      <div>
        <h3 className="font-display font-bold text-ink text-sm mb-2">Turnos asignados</h3>

        {cargando && (
          <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}
          </div>
        )}

        {!cargando && turnos.length > 0 && (
          <>
            {/* Vista movil: tarjetas apiladas */}
            <div className="sm:hidden space-y-3">
              {turnos.map((t) => (
                <div key={t.id} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-ink text-sm">{t.empleadas?.nombre_completo ?? 'Empleada desconocida'}</p>
                    <BotonConfirmar onConfirmar={() => eliminar(t.id)} pregunta="¿Eliminar?" className="p-1.5" aria-label="Eliminar turno"><Trash2 size={15} /></BotonConfirmar>
                  </div>
                  <p className="text-sm text-muted flex items-center gap-1.5">
                    <Clock size={13} /> {DIAS_SEMANA[t.dia_semana]}, {t.hora_inicio.slice(0, 5)} - {t.hora_fin.slice(0, 5)}
                  </p>
                  <p className="text-sm text-ink flex items-center gap-1.5">
                    <MapPin size={13} /> {t.ubicaciones_portales?.nombre ?? 'Edificio desconocido'}
                  </p>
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
                      <th className="text-left font-medium text-muted px-4 py-3">Día</th>
                      <th className="text-left font-medium text-muted px-4 py-3">Horario</th>
                      <th className="text-left font-medium text-muted px-4 py-3">Edificio</th>
                      <th className="text-left font-medium text-muted px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {turnos.map((t) => (
                      <tr key={t.id} className="transition-colors hover:bg-black/[0.02]">
                        <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{t.empleadas?.nombre_completo ?? 'Empleada desconocida'}</td>
                        <td className="px-4 py-3 text-ink whitespace-nowrap">{DIAS_SEMANA[t.dia_semana]}</td>
                        <td className="px-4 py-3 text-ink whitespace-nowrap">{t.hora_inicio.slice(0, 5)} - {t.hora_fin.slice(0, 5)}</td>
                        <td className="px-4 py-3 text-ink">{t.ubicaciones_portales?.nombre ?? 'Edificio desconocido'}</td>
                        <td className="px-4 py-3">
                          <BotonConfirmar onConfirmar={() => eliminar(t.id)} pregunta="¿Eliminar?" className="p-1.5" aria-label="Eliminar turno"><Trash2 size={15} /></BotonConfirmar>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {!cargando && turnos.length === 0 && <p className="text-sm text-muted bg-white border border-black/5 rounded-2xl shadow-sm p-5">No hay turnos asignados todavía.</p>}
      </div>
    </div>
  )
}

export function ConfiguracionPage() {
  const [tab, setTab] = useState<Tab>('ubicaciones')

  return (
    <div className="space-y-4">
      <Pestanas
        opciones={[
          { id: 'ubicaciones', etiqueta: 'Ubicaciones QR', icono: MapPin },
          { id: 'turnos', etiqueta: 'Turnos', icono: Settings },
          { id: 'reposicion', etiqueta: 'Reposición', icono: Package },
          { id: 'clientes', etiqueta: 'Accesos de cliente' },
        ]}
        activa={tab}
        onCambiar={setTab}
      />

      {tab === 'ubicaciones' && <TabUbicaciones />}
      {tab === 'turnos' && <TabTurnos />}
      {tab === 'reposicion' && <TabReposicionConfiguracion />}
      {tab === 'clientes' && <TabAccesosCliente />}
    </div>
  )
}