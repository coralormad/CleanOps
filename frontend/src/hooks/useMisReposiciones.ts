import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarStaff } from '../lib/notificaciones'
import type { ReposicionConDetalle } from './useReposiciones'

interface NuevaReposicion {
  productoId: string
  ubicacionId: string
  cantidad: number
  notas: string
}

// Vista de empleada: solo sus solicitudes (RLS lo garantiza también en servidor).
export function useMisReposiciones(empleadaId: string | undefined, nombreEmpleada?: string) {
  const [reposiciones, setReposiciones] = useState<ReposicionConDetalle[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    if (!empleadaId) return
    setCargando(true)
    const { data, error } = await supabase
      .from('solicitudes_reposicion')
      .select('id, empleada_id, cantidad, estado, notas, created_at, resuelta_at, productos ( nombre, unidad ), ubicaciones_portales ( nombre )')
      .eq('empleada_id', empleadaId)
      .order('created_at', { ascending: false })

    if (!error && data) setReposiciones(data as unknown as ReposicionConDetalle[])
    setCargando(false)
  }, [empleadaId])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: NuevaReposicion): Promise<{ ok: boolean; mensaje: string }> => {
    if (!empleadaId) return { ok: false, mensaje: 'No hay sesion activa' }
    if (!Number.isInteger(datos.cantidad) || datos.cantidad < 1) {
      return { ok: false, mensaje: 'La cantidad debe ser un número entero mayor que 0' }
    }
    setGuardando(true)
    const { error } = await supabase.from('solicitudes_reposicion').insert({
      empleada_id: empleadaId,
      producto_id: datos.productoId,
      ubicacion_id: datos.ubicacionId,
      cantidad: datos.cantidad,
      notas: datos.notas.trim() || null,
    })
    setGuardando(false)

    if (error) return { ok: false, mensaje: 'Error al enviar la solicitud: ' + error.message }

    notificarStaff((nombreEmpleada ?? 'Una empleada') + ' ha solicitado reposición de productos', '/admin/reposicion')
    await cargar()
    return { ok: true, mensaje: 'Solicitud enviada correctamente' }
  }

  return { reposiciones, cargando, guardando, crear }
}
