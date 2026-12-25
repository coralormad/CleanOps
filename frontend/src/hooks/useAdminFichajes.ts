import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarEmpleada } from '../lib/notificaciones'
import { obtenerUrlFoto } from '../lib/fotosFichaje'

export interface ItemCuestionario {
  usado: boolean
  cantidad_aprox: number | null
  productos: { nombre: string; unidad: string } | null
}

export interface FichajeConDetalle {
  id: string
  empleada_id: string
  tipo: 'entrada' | 'salida'
  metodo: string
  fecha_hora_dispositivo: string
  dentro_del_radio: boolean | null
  distancia_metros: number | null
  foto_antes_url: string | null
  foto_despues_url: string | null
  estado_revision: 'pendiente' | 'aprobado' | 'rechazado'
  empleadas: { nombre_completo: string } | null
  ubicaciones_portales: { nombre: string } | null
  cuestionario?: ItemCuestionario[]
}

export function useAdminFichajes(revisorId: string | undefined) {
  const [fichajes, setFichajes] = useState<FichajeConDetalle[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('fichajes')
      .select(
        `id, empleada_id, tipo, metodo, fecha_hora_dispositivo, dentro_del_radio, distancia_metros,
         foto_antes_url, foto_despues_url, estado_revision,
         empleadas!fichajes_empleada_id_fkey ( nombre_completo ),
         ubicaciones_portales ( nombre )`
      )
      .order('fecha_hora_dispositivo', { ascending: false })
      .limit(50)

    if (error) {
      console.error('Error cargando fichajes', error)
    }

    if (!error && data) {
      const lista = data as unknown as FichajeConDetalle[]

      // Consulta aparte y tolerante: si aun no existen las tablas del cuestionario, los fichajes siguen cargando
      const idsSalida = lista.filter((f) => f.tipo === 'salida').map((f) => f.id)
      if (idsSalida.length > 0) {
        const { data: cuestionarios } = await supabase
          .from('cuestionarios_turno')
          .select('fichaje_id, cuestionario_items ( usado, cantidad_aprox, productos ( nombre, unidad ) )')
          .in('fichaje_id', idsSalida)

        const porFichaje = new Map<string, ItemCuestionario[]>()
        for (const c of (cuestionarios ?? []) as unknown as { fichaje_id: string; cuestionario_items: ItemCuestionario[] }[]) {
          porFichaje.set(c.fichaje_id, c.cuestionario_items)
        }
        for (const f of lista) f.cuestionario = porFichaje.get(f.id)
      }

      // Las fotos se guardan en un bucket privado: se generan URLs firmadas solo para el panel de staff
      await Promise.all(
        lista.map(async (f) => {
          f.foto_antes_url = await obtenerUrlFoto(f.foto_antes_url)
          f.foto_despues_url = await obtenerUrlFoto(f.foto_despues_url)
        }),
      )

      setFichajes(lista)
    }
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const revisar = async (fichajeId: string, nuevoEstado: 'aprobado' | 'rechazado') => {
    if (!revisorId) return
    const fichaje = fichajes.find((f) => f.id === fichajeId)

    await supabase
      .from('fichajes')
      .update({
        estado_revision: nuevoEstado,
        revisado_por: revisorId,
        revisado_en: new Date().toISOString(),
      })
      .eq('id', fichajeId)

    if (fichaje) {
      const nombreUbicacion = fichaje.ubicaciones_portales?.nombre ?? 'un edificio'
      const mensajeAviso = 'Tu fichaje de ' + fichaje.tipo + ' en ' + nombreUbicacion + ' ha sido ' + nuevoEstado
      notificarEmpleada(fichaje.empleada_id, mensajeAviso, '/historial')
    }

    await cargar()
  }

  return { fichajes, cargando, revisar, recargar: cargar }
}