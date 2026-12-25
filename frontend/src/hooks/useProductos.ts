import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface Producto {
  id: string
  nombre: string
  unidad: string
  activo: boolean
}

interface DatosProducto {
  nombre: string
  unidad: string
}

export function useProductos(soloActivos = false) {
  const [productos, setProductos] = useState<Producto[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    let consulta = supabase.from('productos').select('id, nombre, unidad, activo')
    if (soloActivos) consulta = consulta.eq('activo', true)
    const { data, error } = await consulta.order('nombre', { ascending: true })

    if (!error && data) setProductos(data)
    setCargando(false)
  }, [soloActivos])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: DatosProducto): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)
    const { error } = await supabase.from('productos').insert({
      nombre: datos.nombre.trim(),
      unidad: datos.unidad.trim() || 'unidad',
    })
    setGuardando(false)

    if (error) return { ok: false, mensaje: 'Error al crear el producto: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Producto creado correctamente' }
  }

  const actualizar = async (id: string, datos: DatosProducto): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)
    const { error } = await supabase
      .from('productos')
      .update({ nombre: datos.nombre.trim(), unidad: datos.unidad.trim() || 'unidad' })
      .eq('id', id)
    setGuardando(false)

    if (error) return { ok: false, mensaje: 'Error al actualizar el producto: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Producto actualizado correctamente' }
  }

  const alternarActivo = async (id: string, activo: boolean) => {
    await supabase.from('productos').update({ activo }).eq('id', id)
    await cargar()
  }

  return { productos, cargando, guardando, crear, actualizar, alternarActivo }
}
