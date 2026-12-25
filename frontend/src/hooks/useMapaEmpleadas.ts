import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface PosicionEmpleada {
  empleadaId: string
  nombreCompleto: string
  tipo: 'entrada' | 'salida'
  hora: string
  latitud: number
  longitud: number
  distanciaMetros: number | null
  dentroDelRadio: boolean | null
  ubicacionNombre: string | null
}

interface FichajeMapaCrudo {
  empleada_id: string
  tipo: 'entrada' | 'salida'
  fecha_hora_dispositivo: string
  latitud_capturada: number | null
  longitud_capturada: number | null
  distancia_metros: number | null
  dentro_del_radio: boolean | null
  empleadas: { nombre_completo: string } | null
  ubicaciones_portales: { nombre: string } | null
}

function inicioDeHoyISO(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

// Ultima posicion conocida de cada empleada hoy (a partir de su ultimo fichaje con GPS).
export function useMapaEmpleadas() {
  const [posiciones, setPosiciones] = useState<PosicionEmpleada[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)

    const { data, error: errorConsulta } = await supabase
      .from('fichajes')
      .select(
        `empleada_id, tipo, fecha_hora_dispositivo, latitud_capturada, longitud_capturada,
         distancia_metros, dentro_del_radio,
         empleadas!fichajes_empleada_id_fkey ( nombre_completo ),
         ubicaciones_portales ( nombre )`
      )
      .gte('fecha_hora_dispositivo', inicioDeHoyISO())
      .not('latitud_capturada', 'is', null)
      .not('longitud_capturada', 'is', null)
      .order('fecha_hora_dispositivo', { ascending: false })

    if (errorConsulta) {
      setError('No se pudieron cargar las posiciones.')
      setPosiciones([])
      setCargando(false)
      return
    }

    const ultimaPorEmpleada = new Map<string, PosicionEmpleada>()
    for (const f of (data ?? []) as unknown as FichajeMapaCrudo[]) {
      if (ultimaPorEmpleada.has(f.empleada_id)) continue
      if (f.latitud_capturada == null || f.longitud_capturada == null) continue
      ultimaPorEmpleada.set(f.empleada_id, {
        empleadaId: f.empleada_id,
        nombreCompleto: f.empleadas?.nombre_completo ?? 'Empleada',
        tipo: f.tipo,
        hora: f.fecha_hora_dispositivo,
        latitud: f.latitud_capturada,
        longitud: f.longitud_capturada,
        distanciaMetros: f.distancia_metros,
        dentroDelRadio: f.dentro_del_radio,
        ubicacionNombre: f.ubicaciones_portales?.nombre ?? null,
      })
    }

    setPosiciones([...ultimaPorEmpleada.values()].sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto)))
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  return { posiciones, cargando, error, recargar: cargar }
}
