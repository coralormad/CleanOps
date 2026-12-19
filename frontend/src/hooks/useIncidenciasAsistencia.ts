import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useTurnos } from './useTurnos'
import { detectarIncidencias, type FichajeBase } from '../lib/incidenciasAsistencia'

// Incidencias de asistencia (no ha fichado, entrada tardía, salida anticipada) del periodo, frente a los turnos planificados.
export function useIncidenciasAsistencia(desde: string, hasta: string) {
  const { turnos, cargando: cargandoTurnos } = useTurnos()
  const [fichajes, setFichajes] = useState<FichajeBase[]>([])
  const [cargandoFichajes, setCargandoFichajes] = useState(true)
  const [ahora] = useState(() => new Date())

  useEffect(() => {
    let cancelado = false
    async function cargar() {
      setCargandoFichajes(true)
      const { data, error } = await supabase
        .from('fichajes')
        .select('empleada_id, ubicacion_id, tipo, fecha_hora_dispositivo')
        .gte('fecha_hora_dispositivo', desde + 'T00:00:00')
        .lte('fecha_hora_dispositivo', hasta + 'T23:59:59')
      if (cancelado) return
      setFichajes(!error && data ? (data as FichajeBase[]) : [])
      setCargandoFichajes(false)
    }
    cargar()
    return () => {
      cancelado = true
    }
  }, [desde, hasta])

  const incidencias = useMemo(
    () => detectarIncidencias(turnos, fichajes, desde, hasta, ahora),
    [turnos, fichajes, desde, hasta, ahora],
  )

  return { incidencias, cargando: cargandoTurnos || cargandoFichajes }
}
