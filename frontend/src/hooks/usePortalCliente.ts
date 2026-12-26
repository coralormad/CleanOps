import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { TurnoContrato } from '../lib/horasContrato'
import { obtenerUrlFoto } from '../lib/fotosFichaje'

export interface InspeccionCliente {
  id: string
  ubicacion_id: string
  semana: string
  puntuacion: number
  ubicaciones_portales: { nombre: string } | null
}

export interface FotoCliente {
  inspeccion_id: string
  descripcion: string
  ok: boolean
  foto_url: string
}

export interface SolicitudCliente {
  id: string
  cantidad: number
  estado: string
  created_at: string
  productos: { nombre: string; unidad: string } | null
  ubicaciones_portales: { nombre: string } | null
}

// Datos del portal. Las politicas RLS ya limitan todo a los edificios del contrato del cliente.
export function usePortalCliente() {
  const [turnos, setTurnos] = useState<TurnoContrato[]>([])
  const [inspecciones, setInspecciones] = useState<InspeccionCliente[]>([])
  const [fotos, setFotos] = useState<FotoCliente[]>([])
  const [solicitudes, setSolicitudes] = useState<SolicitudCliente[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelado = false
    async function cargar() {
      const [t, i, r, s] = await Promise.all([
        supabase.from('turnos').select('empleada_id, ubicacion_id, dia_semana, hora_inicio, hora_fin, empleadas ( nombre_completo ), ubicaciones_portales ( nombre )'),
        supabase.from('inspecciones').select('id, ubicacion_id, semana, puntuacion, ubicaciones_portales ( nombre )').order('semana', { ascending: false }).limit(200),
        supabase.from('inspeccion_respuestas').select('inspeccion_id, descripcion, ok, foto_url').not('foto_url', 'is', null).limit(500),
        supabase.from('solicitudes_reposicion').select('id, cantidad, estado, created_at, productos ( nombre, unidad ), ubicaciones_portales ( nombre )').order('created_at', { ascending: false }).limit(200),
      ])
      if (cancelado) return
      setError([t, i, r, s].some((res) => res.error))

      const crudosTurnos = (t.data ?? []) as unknown as {
        empleada_id: string
        ubicacion_id: string
        dia_semana: number
        hora_inicio: string
        hora_fin: string
        empleadas: { nombre_completo: string } | null
        ubicaciones_portales: { nombre: string } | null
      }[]
      setTurnos(
        crudosTurnos.map((c) => ({
          empleadaId: c.empleada_id,
          empleadaNombre: c.empleadas?.nombre_completo ?? 'Empleada',
          ubicacionId: c.ubicacion_id,
          ubicacionNombre: c.ubicaciones_portales?.nombre ?? 'Edificio',
          dia_semana: c.dia_semana,
          hora_inicio: c.hora_inicio,
          hora_fin: c.hora_fin,
        })),
      )
      setInspecciones((i.data ?? []) as unknown as InspeccionCliente[])
      // Las fotos estan en un bucket privado: se guarda la ruta y aqui se firman para mostrarlas
      const fotosCrudas = (r.data ?? []) as unknown as FotoCliente[]
      const firmadas = await Promise.all(fotosCrudas.map(async (f) => ({ ...f, foto_url: (await obtenerUrlFoto(f.foto_url)) ?? '' })))
      if (cancelado) return
      setFotos(firmadas.filter((f) => f.foto_url))
      setSolicitudes((s.data ?? []) as unknown as SolicitudCliente[])
      setCargando(false)
    }
    cargar()
    return () => {
      cancelado = true
    }
  }, [])

  return { turnos, inspecciones, fotos, solicitudes, cargando, error }
}
