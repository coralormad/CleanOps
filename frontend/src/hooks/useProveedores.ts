import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export type TipoProveedor = 'tienda' | 'mayorista' | 'online'

export interface Proveedor {
  id: string
  nombre: string
  tipo: TipoProveedor
  direccion: string | null
  latitud: number | null
  longitud: number | null
  web: string | null
  activo: boolean
  gasto_envio: number
  envio_gratis_desde: number | null
}

export interface NuevoProveedor {
  nombre: string
  tipo: TipoProveedor
  direccion: string
  latitud: number | null
  longitud: number | null
  web: string
  gastoEnvio: number
  envioGratisDesde: number | null
}

export function useProveedores() {
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('proveedores')
      .select('id, nombre, tipo, direccion, latitud, longitud, web, activo, gasto_envio, envio_gratis_desde')
      .order('nombre', { ascending: true })

    if (!error && data) {
      setProveedores(
        data.map((p) => ({
          ...p,
          gasto_envio: Number(p.gasto_envio),
          envio_gratis_desde: p.envio_gratis_desde == null ? null : Number(p.envio_gratis_desde),
        })) as Proveedor[],
      )
    }
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: NuevoProveedor): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)
    const { error } = await supabase.from('proveedores').insert({
      nombre: datos.nombre.trim(),
      tipo: datos.tipo,
      direccion: datos.direccion || null,
      latitud: datos.latitud,
      longitud: datos.longitud,
      web: datos.web.trim() || null,
      gasto_envio: datos.tipo === 'online' ? datos.gastoEnvio : 0,
      envio_gratis_desde: datos.tipo === 'online' ? datos.envioGratisDesde : null,
    })
    setGuardando(false)

    if (error) return { ok: false, mensaje: 'Error al crear el proveedor: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Proveedor creado correctamente' }
  }

  const alternarActivo = async (id: string, activo: boolean) => {
    await supabase.from('proveedores').update({ activo }).eq('id', id)
    await cargar()
  }

  return { proveedores, cargando, guardando, crear, alternarActivo }
}
