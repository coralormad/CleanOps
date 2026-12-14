import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface ConsumoItem {
  producto_id: string
  cantidad: number
  empleada_id: string
  empleada: string
}

export const DIAS_CONSUMO = 30

// Producto usado segun los cuestionarios de fin de turno de los ultimos 30 dias
export function useConsumoMensual() {
  const [items, setItems] = useState<ConsumoItem[]>([])
  const [cuestionarios, setCuestionarios] = useState(0)
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const cargar = async () => {
      const desde = new Date(Date.now() - DIAS_CONSUMO * 24 * 3600 * 1000).toISOString()
      const { data, error } = await supabase
        .from('cuestionario_items')
        .select('producto_id, cantidad_aprox, cuestionario_id, cuestionarios_turno!inner ( empleada_id, created_at, empleadas ( nombre_completo ) )')
        .eq('usado', true)
        .gte('cuestionarios_turno.created_at', desde)

      if (!error && data) {
        const filas = data as unknown as {
          producto_id: string
          cantidad_aprox: number | null
          cuestionario_id: string
          cuestionarios_turno: { empleada_id: string; empleadas: { nombre_completo: string } | null }
        }[]
        setItems(filas.map((f) => ({
          producto_id: f.producto_id,
          cantidad: Number(f.cantidad_aprox ?? 0),
          empleada_id: f.cuestionarios_turno.empleada_id,
          empleada: f.cuestionarios_turno.empleadas?.nombre_completo ?? 'Empleada desconocida',
        })))
        setCuestionarios(new Set(filas.map((f) => f.cuestionario_id)).size)
      }
      setCargando(false)
    }
    cargar()
  }, [])

  return { items, cuestionarios, cargando }
}
