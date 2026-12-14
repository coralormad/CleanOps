import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

// Productos asignados a un edificio (admin: lectura y edicion)
export function useProductosUbicacion(ubicacionId: string) {
  const [asignados, setAsignados] = useState<string[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase.from('productos_ubicacion').select('producto_id').eq('ubicacion_id', ubicacionId)
    if (!error && data) setAsignados(data.map((r) => r.producto_id as string))
    setCargando(false)
  }, [ubicacionId])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardar = async (nuevos: string[]): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)
    const anadir = nuevos.filter((id) => !asignados.includes(id))
    const quitar = asignados.filter((id) => !nuevos.includes(id))

    if (anadir.length > 0) {
      const { error } = await supabase.from('productos_ubicacion').insert(anadir.map((producto_id) => ({ ubicacion_id: ubicacionId, producto_id })))
      if (error) {
        setGuardando(false)
        return { ok: false, mensaje: 'Error al asignar productos: ' + error.message }
      }
    }
    if (quitar.length > 0) {
      const { error } = await supabase.from('productos_ubicacion').delete().eq('ubicacion_id', ubicacionId).in('producto_id', quitar)
      if (error) {
        setGuardando(false)
        await cargar()
        return { ok: false, mensaje: 'Error al quitar productos: ' + error.message }
      }
    }
    setGuardando(false)
    await cargar()
    return { ok: true, mensaje: 'Productos del edificio actualizados' }
  }

  return { asignados, cargando, guardando, guardar }
}
