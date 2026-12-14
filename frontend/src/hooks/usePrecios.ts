import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface PrecioProducto {
  id: string
  producto_id: string
  proveedor_id: string
  precio: number
  // 0 = precio base; >0 = precio que aplica al comprar esa cantidad o mas (descuento por volumen)
  cantidad_minima: number
  updated_at: string
}

export function usePrecios() {
  const [precios, setPrecios] = useState<PrecioProducto[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('precios_producto')
      .select('id, producto_id, proveedor_id, precio, cantidad_minima, updated_at')

    if (!error && data) {
      setPrecios(data.map((p) => ({ ...p, precio: Number(p.precio), cantidad_minima: Number(p.cantidad_minima ?? 0) })) as PrecioProducto[])
    }
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardar = async (productoId: string, proveedorId: string, precio: number, cantidadMinima = 0): Promise<{ ok: boolean; mensaje: string }> => {
    if (!Number.isFinite(precio) || precio <= 0) return { ok: false, mensaje: 'El precio debe ser mayor que 0' }
    if (!Number.isFinite(cantidadMinima) || cantidadMinima < 0) return { ok: false, mensaje: 'La cantidad minima no puede ser negativa' }
    const { error } = await supabase.from('precios_producto').upsert(
      { producto_id: productoId, proveedor_id: proveedorId, precio, cantidad_minima: cantidadMinima, updated_at: new Date().toISOString() },
      { onConflict: 'producto_id,proveedor_id,cantidad_minima' },
    )
    if (error) return { ok: false, mensaje: 'Error al guardar el precio: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Precio guardado' }
  }

  return { precios, cargando, guardar }
}
