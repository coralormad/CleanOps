import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getCurrentPositionSafe } from '../lib/geoValidation'
import {
  encolarFichaje, obtenerFichajesPendientes, eliminarFichajePendiente,
  encolarCuestionario, obtenerCuestionariosPendientes, eliminarCuestionarioPendiente,
  type RespuestaCuestionario, type CuestionarioPendiente, type PosicionCapturada,
} from '../lib/offlineQueue'
import { BUCKET_FOTOS } from '../lib/fotosFichaje'

interface ResultadoFichaje {
  ok: boolean
  mensaje: string
}

// Respuesta de la funcion registrar_fichaje (supabase/sql/fase5_prueba_fiable.sql)
interface FichajeRegistrado {
  id: string
  ubicacion_id: string
  ubicacion_nombre: string
  distancia_metros: number | null
  dentro_del_radio: boolean | null
}

// supabase-js no lanza al fallar la red: devuelve un error sin codigo (los errores de Postgres/PostgREST siempre lo traen)
function esErrorDeRed(error: { code?: string }): boolean {
  return !error.code
}

// Posicion en el momento de fichar. Se toma aqui, antes de encolar, para que un fichaje offline conserve la suya.
async function capturarPosicion(): Promise<PosicionCapturada | null> {
  const posicion = await getCurrentPositionSafe()
  if (!posicion) return null
  return { latitud: posicion.coords.latitude, longitud: posicion.coords.longitude }
}

// Devuelve la ruta dentro del bucket privado (no una URL): las fotos se leen con URLs firmadas.
// La ruta sale del id del fichaje, asi que reintentar no deja fotos huerfanas.
async function subirFotoStorage(empleadaId: string, fichajeId: string, blob: Blob, nombreOriginal: string): Promise<string | null> {
  const extension = nombreOriginal.split('.').pop() || 'jpg'
  const ruta = empleadaId + '/' + fichajeId + '.' + extension
  const { error } = await supabase.storage.from(BUCKET_FOTOS).upload(ruta, blob)
  if (error) {
    // Ya subida en un intento anterior: vale
    const yaExiste = (error as { statusCode?: string }).statusCode === '409' || /already exists/i.test(error.message)
    if (!yaExiste) {
      console.error('Error subiendo foto', error)
      return null
    }
  }
  return ruta
}

async function insertarCuestionario(c: Omit<CuestionarioPendiente, 'id'>): Promise<boolean> {
  const { data: cab, error } = await supabase
    .from('cuestionarios_turno')
    .upsert({ fichaje_id: c.fichajeId, empleada_id: c.empleadaId, ubicacion_id: c.ubicacionId }, { onConflict: 'fichaje_id' })
    .select('id')
    .single()
  if (error || !cab) return false

  const { error: errorItems } = await supabase.from('cuestionario_items').upsert(
    c.respuestas.map((r) => ({ cuestionario_id: cab.id, producto_id: r.productoId, usado: r.usado, cantidad_aprox: r.usado ? r.cantidadAprox : null })),
    { onConflict: 'cuestionario_id,producto_id' },
  )
  return !errorItems
}

// Lanza si no hay conexion (quien llama encola); devuelve ok:false solo para rechazos definitivos del servidor.
async function insertarFichajeRemoto(params: {
  id: string
  empleadaId: string
  codigoQr: string
  tipo: 'entrada' | 'salida'
  fechaHoraDispositivo: string
  posicion: PosicionCapturada | null
  fotoBlob?: Blob | null
  fotoNombre?: string | null
  cuestionario?: RespuestaCuestionario[]
}): Promise<ResultadoFichaje> {
  let fotoRuta: string | null = null
  if (params.fotoBlob && params.fotoNombre) {
    fotoRuta = await subirFotoStorage(params.empleadaId, params.id, params.fotoBlob, params.fotoNombre)
  }

  // El servidor calcula distancia, radio, hora y aviso al staff: el cliente solo envia lo que capturo.
  const { data, error } = await supabase.rpc('registrar_fichaje', {
    p_codigo_qr: params.codigoQr,
    p_tipo: params.tipo,
    p_latitud: params.posicion?.latitud ?? null,
    p_longitud: params.posicion?.longitud ?? null,
    p_fecha_dispositivo: params.fechaHoraDispositivo,
    p_foto_ruta: fotoRuta,
    p_id: params.id,
  })

  if (error) {
    if (esErrorDeRed(error)) throw new Error('Sin conexion con el servidor')
    if (error.code === 'P0002') return { ok: false, mensaje: 'Codigo QR no reconocido' }
    return { ok: false, mensaje: 'Error al guardar el fichaje: ' + error.message }
  }

  const fichaje = data as FichajeRegistrado

  // El cuestionario va vinculado al fichaje de salida; si falla, se reintenta sin duplicar el fichaje
  let avisoCuestionario = ''
  if (params.tipo === 'salida' && params.cuestionario && params.cuestionario.length > 0) {
    const datosCuestionario = { fichajeId: fichaje.id, empleadaId: params.empleadaId, ubicacionId: fichaje.ubicacion_id, respuestas: params.cuestionario }
    const guardado = await insertarCuestionario(datosCuestionario).catch(() => false)
    if (!guardado) {
      await encolarCuestionario({ id: crypto.randomUUID(), ...datosCuestionario })
      avisoCuestionario = ' (cuestionario guardado en el dispositivo, se enviara automaticamente)'
    }
  }

  const base = 'Fichaje de ' + params.tipo + ' registrado en ' + fichaje.ubicacion_nombre
  return {
    ok: true,
    mensaje: fichaje.dentro_del_radio === false
      ? base + ' (fuera del radio esperado, quedara marcado para revision)' + avisoCuestionario
      : base + avisoCuestionario,
  }
}

// Evita que dos sincronizaciones a la vez envien el mismo fichaje (el servidor tampoco lo duplicaria: usa el id)
let sincronizando = false

export function useCheckIn(empleadaId: string | undefined) {
  const [procesando, setProcesando] = useState(false)
  const [pendientes, setPendientes] = useState(0)

  const actualizarContadorPendientes = async () => {
    const items = await obtenerFichajesPendientes()
    setPendientes(items.length)
  }

  const registrarFichaje = async (codigoQr: string, tipo: 'entrada' | 'salida', foto?: File | null, cuestionario?: RespuestaCuestionario[]): Promise<ResultadoFichaje> => {
    if (!empleadaId) return { ok: false, mensaje: 'No hay sesion activa' }

    setProcesando(true)
    const fechaHoraDispositivo = new Date().toISOString()
    // Mismo id para el envio y para la cola: si se reintenta, el servidor reconoce el fichaje
    const id = crypto.randomUUID()

    try {
      const posicion = await capturarPosicion()
      const encolar = async () => {
        await encolarFichaje({
          id,
          empleadaId,
          codigoQr,
          tipo,
          fotoBlob: foto ?? null,
          fotoNombre: foto?.name ?? null,
          fechaHoraDispositivo,
          posicion,
          cuestionario,
        })
        await actualizarContadorPendientes()
      }

      if (!navigator.onLine) {
        await encolar()
        return { ok: true, mensaje: 'Sin conexion: fichaje guardado en el dispositivo, se enviara automaticamente al recuperar senal' }
      }

      try {
        return await insertarFichajeRemoto({
          id,
          empleadaId,
          codigoQr,
          tipo,
          fechaHoraDispositivo,
          posicion,
          fotoBlob: foto ?? null,
          fotoNombre: foto?.name ?? null,
          cuestionario,
        })
      } catch {
        await encolar()
        return { ok: true, mensaje: 'No se pudo conectar: fichaje guardado en el dispositivo, se reintentara automaticamente' }
      }
    } finally {
      setProcesando(false)
    }
  }

  const sincronizarPendientes = async () => {
    if (sincronizando) return
    sincronizando = true
    try {
      const items = await obtenerFichajesPendientes()
      for (const item of items) {
        try {
          const resultado = await insertarFichajeRemoto({
            id: item.id,
            empleadaId: item.empleadaId,
            codigoQr: item.codigoQr,
            tipo: item.tipo,
            fechaHoraDispositivo: item.fechaHoraDispositivo,
            posicion: item.posicion ?? null,
            fotoBlob: item.fotoBlob,
            fotoNombre: item.fotoNombre,
            cuestionario: item.cuestionario,
          })
          if (resultado.ok) {
            await eliminarFichajePendiente(item.id)
          }
        } catch {
          // Sin conexion: se queda en la cola y se sigue con el siguiente en la proxima sincronizacion
          break
        }
      }
      for (const c of await obtenerCuestionariosPendientes()) {
        if (await insertarCuestionario(c)) await eliminarCuestionarioPendiente(c.id)
      }
      await actualizarContadorPendientes()
    } finally {
      sincronizando = false
    }
  }

  return { registrarFichaje, procesando, pendientes, actualizarContadorPendientes, sincronizarPendientes }
}
