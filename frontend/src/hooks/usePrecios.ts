import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { PrecioTramo } from '../lib/comparativaPrecios'

interface NuevoPrecio {
  productoId: string
  proveedorId: string
  precioUnitario: number
  cantidadMinima: number
}

export function usePrecios() {
  const [precios, setPrecios] = useState<PrecioTramo[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase.from('precios_producto').select('id, producto_id, proveedor_id, precio_unitario, cantidad_minima')
    if (!error && data) setPrecios(data as PrecioTramo[])
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: NuevoPrecio): Promise<{ ok: boolean; mensaje: string }> => {
    const { error } = await supabase.from('precios_producto').insert({
      producto_id: datos.productoId,
      proveedor_id: datos.proveedorId,
      precio_unitario: datos.precioUnitario,
      cantidad_minima: datos.cantidadMinima,
    })
    if (error) {
      const duplicado = error.code === '23505'
      return { ok: false, mensaje: duplicado ? 'Ya existe un precio de ese proveedor para ese producto y tramo.' : 'Error al guardar el precio: ' + error.message }
    }
    await cargar()
    return { ok: true, mensaje: 'Precio guardado correctamente' }
  }

  const eliminar = async (id: string) => {
    await supabase.from('precios_producto').delete().eq('id', id)
    await cargar()
  }

  return { precios, cargando, crear, eliminar }
}
