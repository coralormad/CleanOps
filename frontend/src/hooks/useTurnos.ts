import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarEmpleada } from '../lib/notificaciones'

export interface TurnoConDetalle {
  id: string
  empleada_id: string
  ubicacion_id: string
  dia_semana: number
  hora_inicio: string
  hora_fin: string
  empleadas: { nombre_completo: string } | null
  ubicaciones_portales: { nombre: string } | null
}

interface NuevoTurno {
  empleadaId: string
  ubicacionId: string
  diasSemana: number[]
  horaInicio: string
  horaFin: string
}

const DIAS = ['', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo']

export function useTurnos() {
  const [turnos, setTurnos] = useState<TurnoConDetalle[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('turnos')
      .select('id, empleada_id, ubicacion_id, dia_semana, hora_inicio, hora_fin, empleadas ( nombre_completo ), ubicaciones_portales ( nombre )')
      .order('dia_semana', { ascending: true })
      .order('hora_inicio', { ascending: true })

    if (!error && data) setTurnos(data as unknown as TurnoConDetalle[])
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: NuevoTurno): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)

    const { data: ubicacion } = await supabase
      .from('ubicaciones_portales')
      .select('nombre')
      .eq('id', datos.ubicacionId)
      .single()

    // Un unico insert (atomico) con una fila por dia seleccionado
    const { error } = await supabase.from('turnos').insert(
      datos.diasSemana.map((dia) => ({
        empleada_id: datos.empleadaId,
        ubicacion_id: datos.ubicacionId,
        dia_semana: dia,
        hora_inicio: datos.horaInicio,
        hora_fin: datos.horaFin,
      })),
    )
    setGuardando(false)

    if (error) return { ok: false, mensaje: 'Error al crear el turno: ' + error.message }

    const nombreUbicacion = ubicacion?.nombre ?? 'un edificio'
    const nombresDias = datos.diasSemana.map((d) => DIAS[d]).join(', ')
    const mensajeAviso = (datos.diasSemana.length > 1 ? 'Nuevos turnos asignados: ' : 'Nuevo turno asignado: ') + nombresDias + ' ' + datos.horaInicio.slice(0, 5) + '-' + datos.horaFin.slice(0, 5) + ' en ' + nombreUbicacion
    notificarEmpleada(datos.empleadaId, mensajeAviso, '/horario')
    await cargar()
    return { ok: true, mensaje: datos.diasSemana.length > 1 ? datos.diasSemana.length + ' turnos creados correctamente' : 'Turno creado correctamente' }
  }

  const eliminar = async (id: string) => {
    const turno = turnos.find((t) => t.id === id)

    await supabase.from('turnos').delete().eq('id', id)

    if (turno) {
      const nombreUbicacion = turno.ubicaciones_portales?.nombre ?? 'un edificio'
      const mensajeAviso = 'Se ha eliminado tu turno de ' + DIAS[turno.dia_semana] + ' en ' + nombreUbicacion
        notificarEmpleada(turno.empleada_id, mensajeAviso, '/horario')
    }

    await cargar()
  }

  return { turnos, cargando, guardando, crear, eliminar }
}