import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface EmpleadaEnVivo {
  id: string
  nombre: string
  estado: 'presente' | 'fuera'
  portal: string | null
  desde: string | null
  dentroDelRadio: boolean | null
  distanciaMetros: number | null
}

interface FilaFichaje {
  empleada_id: string
  tipo: 'entrada' | 'salida'
  fecha_hora_dispositivo: string
  dentro_del_radio: boolean | null
  distancia_metros: number | null
  ubicaciones_portales: { nombre: string } | null
}

const REFRESCO_MS = 30_000

function inicioDelDiaISO(): string {
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  return hoy.toISOString()
}

export function useEmpleadasEnVivo() {
  const [empleadas, setEmpleadas] = useState<EmpleadaEnVivo[]>([])
  const [cargando, setCargando] = useState(true)
  const [actualizadoEn, setActualizadoEn] = useState<Date | null>(null)

  const cargar = useCallback(async () => {
    const [empleadasRes, fichajesRes] = await Promise.all([
      supabase.from('empleadas').select('id, nombre_completo').eq('rol', 'empleada').eq('activo', true),
      supabase
        .from('fichajes')
        .select('empleada_id, tipo, fecha_hora_dispositivo, dentro_del_radio, distancia_metros, ubicaciones_portales ( nombre )')
        .gte('fecha_hora_dispositivo', inicioDelDiaISO())
        .order('fecha_hora_dispositivo', { ascending: true }),
    ])

    if (empleadasRes.error || fichajesRes.error) {
      console.error('Error cargando empleadas en vivo', empleadasRes.error ?? fichajesRes.error)
      setCargando(false)
      return
    }

    const ultimo = new Map<string, FilaFichaje>()
    for (const f of (fichajesRes.data ?? []) as unknown as FilaFichaje[]) ultimo.set(f.empleada_id, f)

    const lista: EmpleadaEnVivo[] = (empleadasRes.data ?? []).map((e) => {
      const f = ultimo.get(e.id)
      const presente = f?.tipo === 'entrada'
      return {
        id: e.id,
        nombre: e.nombre_completo,
        estado: presente ? 'presente' : 'fuera',
        portal: presente ? (f.ubicaciones_portales?.nombre ?? null) : null,
        desde: presente ? f.fecha_hora_dispositivo : null,
        dentroDelRadio: presente ? f.dentro_del_radio : null,
        distanciaMetros: presente ? f.distancia_metros : null,
      }
    })

    setEmpleadas(lista)
    setActualizadoEn(new Date())
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
    const intervalo = setInterval(cargar, REFRESCO_MS)
    const canal = supabase
      .channel('empleadas-en-vivo')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fichajes' }, () => cargar())
      .subscribe()
    return () => {
      clearInterval(intervalo)
      supabase.removeChannel(canal)
    }
  }, [cargar])

  return { empleadas, cargando, actualizadoEn, recargar: cargar }
}
