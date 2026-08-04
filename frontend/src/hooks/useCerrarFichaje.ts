import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarEmpleada } from '../lib/notificaciones'
import { formatearFechaHora } from '../lib/formato'

interface DatosCierre {
  empleadaId: string
  ubicacionId: string
  ubicacionNombre: string
  fechaHoraSalida: string
}

export function useCerrarFichaje(revisorId: string | undefined) {
  const [cerrando, setCerrando] = useState(false)

  const cerrar = async (datos: DatosCierre): Promise<{ ok: boolean; mensaje: string }> => {
    if (!revisorId) return { ok: false, mensaje: 'No hay sesion activa' }

    setCerrando(true)
    const ahora = new Date().toISOString()

    const { error } = await supabase.from('fichajes').insert({
      empleada_id: datos.empleadaId,
      ubicacion_id: datos.ubicacionId,
      tipo: 'salida',
      metodo: 'manual_supervisor',
      fecha_hora_dispositivo: datos.fechaHoraSalida,
      fecha_hora_servidor: ahora,
      estado_sincronizacion: 'sincronizado',
      estado_revision: 'aprobado',
      revisado_por: revisorId,
      revisado_en: ahora,
    })
    setCerrando(false)

    if (error) return { ok: false, mensaje: 'Error al cerrar el fichaje: ' + error.message }

    const mensajeAviso = 'Gerencia ha cerrado tu fichaje en ' + datos.ubicacionNombre + ' con salida el ' + formatearFechaHora(datos.fechaHoraSalida)
    notificarEmpleada(datos.empleadaId, mensajeAviso, '/historial')

    return { ok: true, mensaje: 'Fichaje cerrado correctamente' }
  }

  return { cerrando, cerrar }
}