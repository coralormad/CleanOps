import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { RangoPrecio } from '../lib/comparativaPrecios'

export function useRangosPrecio() {
  const [rangos, setRangos] = useState<RangoPrecio[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase.from('rangos_precio').select('id, nombre, precio_min, precio_max').order('precio_min', { ascending: true })
    if (!error && data) setRangos(data as RangoPrecio[])
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (nombre: string, min: number, max: number | null): Promise<{ ok: boolean; mensaje: string }> => {
    const { error } = await supabase.from('rangos_precio').insert({ nombre: nombre.trim(), precio_min: min, precio_max: max })
    if (error) return { ok: false, mensaje: 'Error al crear el rango: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Rango creado correctamente' }
  }

  const eliminar = async (id: string) => {
    await supabase.from('rangos_precio').delete().eq('id', id)
    await cargar()
  }

  return { rangos, cargando, crear, eliminar }
}
