import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface Proveedor {
  id: string
  nombre: string
  activo: boolean
}

export function useProveedores() {
  const [proveedores, setProveedores] = useState<Proveedor[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase.from('proveedores').select('id, nombre, activo').order('nombre', { ascending: true })
    if (!error && data) setProveedores(data)
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (nombre: string): Promise<{ ok: boolean; mensaje: string }> => {
    const { error } = await supabase.from('proveedores').insert({ nombre: nombre.trim() })
    if (error) return { ok: false, mensaje: 'Error al crear el proveedor: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Proveedor creado correctamente' }
  }

  const alternarActivo = async (id: string, activo: boolean) => {
    await supabase.from('proveedores').update({ activo }).eq('id', id)
    await cargar()
  }

  return { proveedores, cargando, crear, alternarActivo }
}
