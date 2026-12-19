import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface InspeccionAdmin {
  id: string
  ubicacion_id: string
  semana: string
  puntuacion: number
  empleadas: { nombre_completo: string } | null
  ubicaciones_portales: { nombre: string } | null
}

export interface ItemAdmin {
  id: string
  ubicacion_id: string
  texto: string
  requiere_foto: boolean
  activo: boolean
  ubicaciones_portales: { nombre: string } | null
}

// Inspecciones desde una semana (YYYY-MM-DD, lunes) y gestion de los ítems propios de cada edificio
export function useCalidad(desdeSemana: string) {
  const [inspecciones, setInspecciones] = useState<InspeccionAdmin[]>([])
  const [items, setItems] = useState<ItemAdmin[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const [ins, its] = await Promise.all([
      supabase
        .from('inspecciones')
        .select('id, ubicacion_id, semana, puntuacion, empleadas!inspecciones_empleada_id_fkey ( nombre_completo ), ubicaciones_portales ( nombre )')
        .gte('semana', desdeSemana)
        .order('semana', { ascending: false }),
      supabase
        .from('items_inspeccion')
        .select('id, ubicacion_id, texto, requiere_foto, activo, ubicaciones_portales ( nombre )')
        .order('created_at', { ascending: true }),
    ])
    if (!ins.error && ins.data) setInspecciones(ins.data as unknown as InspeccionAdmin[])
    if (!its.error && its.data) setItems(its.data as unknown as ItemAdmin[])
    setCargando(false)
  }, [desdeSemana])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crearItem = async (ubicacionId: string, texto: string, requiereFoto: boolean) => {
    const limpio = texto.trim()
    if (!limpio) return { ok: false, mensaje: 'El ítem no puede estar vacío' }
    const { error } = await supabase.from('items_inspeccion').insert({ ubicacion_id: ubicacionId, texto: limpio, requiere_foto: requiereFoto })
    if (error) return { ok: false, mensaje: 'Error al crear el ítem: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Ítem añadido a la checklist' }
  }

  const alternarItem = async (id: string, activo: boolean) => {
    const { error } = await supabase.from('items_inspeccion').update({ activo: !activo }).eq('id', id)
    if (error) return { ok: false, mensaje: 'Error al actualizar el ítem: ' + error.message }
    await cargar()
    return { ok: true, mensaje: activo ? 'Ítem desactivado' : 'Ítem activado' }
  }

  return { inspecciones, items, cargando, crearItem, alternarItem }
}
