import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { haversineDistanceMeters, getCurrentPositionSafe } from '../lib/geoValidation'
import {
  encolarFichaje, obtenerFichajesPendientes, eliminarFichajePendiente,
  encolarCuestionario, obtenerCuestionariosPendientes, eliminarCuestionarioPendiente,
  type RespuestaCuestionario, type CuestionarioPendiente,
} from '../lib/offlineQueue'
import { notificarStaff } from '../lib/notificaciones'
import { BUCKET_FOTOS } from '../lib/fotosFichaje'

interface ResultadoFichaje {
  ok: boolean
  mensaje: string
}

// Devuelve la ruta dentro del bucket privado (no una URL publica)
async function subirFotoStorage(empleadaId: string, blob: Blob, nombreOriginal: string): Promise<string | null> {
  const extension = nombreOriginal.split('.').pop() || 'jpg'
  const ruta = empleadaId + '/' + Date.now() + '.' + extension
  const { error } = await supabase.storage.from(BUCKET_FOTOS).upload(ruta, blob)
  if (error) {
    console.error('Error subiendo foto', error)
    return null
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

async function insertarFichajeRemoto(params: {
  empleadaId: string
  nombreEmpleada?: string
  codigoQr: string
  tipo: 'entrada' | 'salida'
  fechaHoraDispositivo: string
  fotoBlob?: Blob | null
  fotoNombre?: string | null
  cuestionario?: RespuestaCuestionario[]
}): Promise<ResultadoFichaje> {
  const { data: ubicacion, error: errorUbicacion } = await supabase
    .from('ubicaciones_portales')
    .select('id, nombre, latitud, longitud, radio_geofence_metros')
    .eq('codigo_qr', params.codigoQr)
    .single()

  if (errorUbicacion || !ubicacion) {
    return { ok: false, mensaje: 'Codigo QR no reconocido' }
  }

  const posicion = await getCurrentPositionSafe()

  let metodo: 'qr_geo' | 'qr_sin_gps' = 'qr_sin_gps'
  let distanciaMetros: number | null = null
  let dentroDelRadio: boolean | null = null
  let lat: number | null = null
  let lon: number | null = null

  if (posicion) {
    metodo = 'qr_geo'
    lat = posicion.coords.latitude
    lon = posicion.coords.longitude
    distanciaMetros = haversineDistanceMeters(lat, lon, ubicacion.latitud, ubicacion.longitud)
    dentroDelRadio = distanciaMetros <= ubicacion.radio_geofence_metros
  }

  let fotoUrl: string | null = null
  if (params.fotoBlob && params.fotoNombre) {
    fotoUrl = await subirFotoStorage(params.empleadaId, params.fotoBlob, params.fotoNombre)
  }

  const datosFichaje: Record<string, unknown> = {
    empleada_id: params.empleadaId,
    ubicacion_id: ubicacion.id,
    tipo: params.tipo,
    metodo,
    latitud_capturada: lat,
    longitud_capturada: lon,
    distancia_metros: distanciaMetros,
    dentro_del_radio: dentroDelRadio,
    fecha_hora_dispositivo: params.fechaHoraDispositivo,
    estado_sincronizacion: 'sincronizado',
  }

  if (fotoUrl) {
    if (params.tipo === 'entrada') datosFichaje.foto_antes_url = fotoUrl
    if (params.tipo === 'salida') datosFichaje.foto_despues_url = fotoUrl
  }

  const { data: fichajeCreado, error: errorInsert } = await supabase.from('fichajes').insert(datosFichaje).select('id').single()
  if (errorInsert || !fichajeCreado) {
    return { ok: false, mensaje: 'Error al guardar el fichaje: ' + (errorInsert?.message ?? 'sin respuesta') }
  }

  // El cuestionario va vinculado al fichaje de salida; si falla, se reintenta sin duplicar el fichaje
  let avisoCuestionario = ''
  if (params.tipo === 'salida' && params.cuestionario && params.cuestionario.length > 0) {
    const datosCuestionario = { fichajeId: fichajeCreado.id as string, empleadaId: params.empleadaId, ubicacionId: ubicacion.id as string, respuestas: params.cuestionario }
    const guardado = await insertarCuestionario(datosCuestionario).catch(() => false)
    if (!guardado) {
      await encolarCuestionario({ id: crypto.randomUUID(), ...datosCuestionario })
      avisoCuestionario = ' (cuestionario guardado en el dispositivo, se enviara automaticamente)'
    }
  }

  if (dentroDelRadio === false) {
    const nombre = params.nombreEmpleada ?? 'Una empleada'
    notificarStaff(nombre + ' ficho fuera del radio esperado en ' + ubicacion.nombre + ' (' + Math.round(distanciaMetros ?? 0) + 'm)', '/admin/fichajes')
  }

  return {
    ok: true,
    mensaje: dentroDelRadio === false
      ? 'Fichaje de ' + params.tipo + ' registrado en ' + ubicacion.nombre + ' (fuera del radio esperado, quedara marcado para revision)' + avisoCuestionario
      : 'Fichaje de ' + params.tipo + ' registrado en ' + ubicacion.nombre + avisoCuestionario,
  }
}

export function useCheckIn(empleadaId: string | undefined, nombreEmpleada?: string) {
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

    try {
      if (!navigator.onLine) {
        await encolarFichaje({
          id: crypto.randomUUID(),
          empleadaId,
          codigoQr,
          tipo,
          fotoBlob: foto ?? null,
          fotoNombre: foto?.name ?? null,
          fechaHoraDispositivo,
          cuestionario,
        })
        await actualizarContadorPendientes()
        return { ok: true, mensaje: 'Sin conexion: fichaje guardado en el dispositivo, se enviara automaticamente al recuperar senal' }
      }

      try {
        return await insertarFichajeRemoto({
          empleadaId,
          nombreEmpleada,
          codigoQr,
          tipo,
          fechaHoraDispositivo,
          fotoBlob: foto ?? null,
          fotoNombre: foto?.name ?? null,
          cuestionario,
        })
      } catch {
        await encolarFichaje({
          id: crypto.randomUUID(),
          empleadaId,
          codigoQr,
          tipo,
          fotoBlob: foto ?? null,
          fotoNombre: foto?.name ?? null,
          fechaHoraDispositivo,
          cuestionario,
        })
        await actualizarContadorPendientes()
        return { ok: true, mensaje: 'No se pudo conectar: fichaje guardado en el dispositivo, se reintentara automaticamente' }
      }
    } finally {
      setProcesando(false)
    }
  }

  const sincronizarPendientes = async () => {
    const items = await obtenerFichajesPendientes()
    for (const item of items) {
      const resultado = await insertarFichajeRemoto({
        empleadaId: item.empleadaId,
        nombreEmpleada,
        codigoQr: item.codigoQr,
        tipo: item.tipo,
        fechaHoraDispositivo: item.fechaHoraDispositivo,
        fotoBlob: item.fotoBlob,
        fotoNombre: item.fotoNombre,
        cuestionario: item.cuestionario,
      })
      if (resultado.ok) {
        await eliminarFichajePendiente(item.id)
      }
    }
    for (const c of await obtenerCuestionariosPendientes()) {
      if (await insertarCuestionario(c)) await eliminarCuestionarioPendiente(c.id)
    }
    await actualizarContadorPendientes()
  }

  return { registrarFichaje, procesando, pendientes, actualizarContadorPendientes, sincronizarPendientes }
}