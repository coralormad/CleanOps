import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarEmpleada } from '../lib/notificaciones'

export type EstadoReposicion = 'pendiente' | 'aprobada' | 'entregada' | 'rechazada'

export interface ReposicionConDetalle {
  id: string
  empleada_id: string
  producto_id?: string // solo en la vista de staff
  cantidad: number
  estado: EstadoReposicion
  notas: string | null
  created_at: string
  resuelta_at: string | null
  productos: { nombre: string; unidad: string } | null
  ubicaciones_portales: { nombre: string } | null
  empleadas: { nombre_completo: string } | null
}

const SELECT_DETALLE =
  'id, empleada_id, producto_id, cantidad, estado, notas, created_at, resuelta_at, productos ( nombre, unidad ), ubicaciones_portales ( nombre ), empleadas ( nombre_completo )'

// Vista de staff: todas las solicitudes de reposición.
export function useReposiciones() {
  const [reposiciones, setReposiciones] = useState<ReposicionConDetalle[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('solicitudes_reposicion')
      .select(SELECT_DETALLE)
      .order('created_at', { ascending: false })

    if (!error && data) setReposiciones(data as unknown as ReposicionConDetalle[])
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const cambiarEstado = async (id: string, nuevoEstado: Exclude<EstadoReposicion, 'pendiente'>) => {
    const solicitud = reposiciones.find((r) => r.id === id)
    const resuelta = nuevoEstado === 'entregada' || nuevoEstado === 'rechazada'

    const { error } = await supabase
      .from('solicitudes_reposicion')
      .update({ estado: nuevoEstado, resuelta_at: resuelta ? new Date().toISOString() : null })
      .eq('id', id)
    if (error) return { ok: false, mensaje: 'Error al actualizar la solicitud: ' + error.message }

    if (solicitud) {
      notificarEmpleada(
        solicitud.empleada_id,
        'Tu solicitud de ' + (solicitud.productos?.nombre ?? 'reposición') + ' está ' + nuevoEstado,
        '/reposicion',
      )
    }
    await cargar()
    return { ok: true, mensaje: 'Solicitud actualizada' }
  }

  return { reposiciones, cargando, cambiarEstado }
}
