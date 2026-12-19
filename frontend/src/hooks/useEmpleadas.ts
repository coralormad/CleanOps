import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import type { Rol } from './useAuth'

export interface EmpleadaListado {
  id: string
  nombre_completo: string
  rol: Rol
  activo: boolean
  email: string | null
}

interface NuevaEmpleada {
  nombreCompleto: string
  email: string
  password: string
}

export function useEmpleadas() {
  const [empleadas, setEmpleadas] = useState<EmpleadaListado[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('empleadas')
      .select('id, nombre_completo, rol, activo')
      .order('nombre_completo', { ascending: true })

    if (!error && data) {
      const { data: emails } = await supabase.rpc('get_emails_empleadas')

      const mapaEmails = new Map<string, string>()
      if (emails) {
        for (const fila of emails as { id: string; email: string }[]) {
          mapaEmails.set(fila.id, fila.email)
        }
      }

      const conEmails = data.map((e) => ({ ...e, email: mapaEmails.get(e.id) ?? null }))
      setEmpleadas(conEmails as EmpleadaListado[])
    }
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const crear = async (datos: NuevaEmpleada): Promise<{ ok: boolean; mensaje: string }> => {
    setGuardando(true)
    const { data, error } = await supabase.functions.invoke('crear-empleada', {
      body: {
        email: datos.email,
        nombreCompleto: datos.nombreCompleto,
        password: datos.password,
      },
    })
    setGuardando(false)

    if (error) {
      // Con un estado no-2xx, el motivo real viene en el cuerpo de la respuesta.
      let detalle = error.message
      const respuesta = (error as { context?: Response }).context
      if (respuesta && typeof respuesta.json === 'function') {
        try {
          const cuerpo = await respuesta.json()
          if (cuerpo?.error) detalle = cuerpo.error
        } catch {
          // el cuerpo no era JSON; nos quedamos con el mensaje genérico
        }
      }
      return { ok: false, mensaje: 'Error al crear la empleada: ' + detalle }
    }
    if (data?.error) return { ok: false, mensaje: data.error }

    await cargar()
    return { ok: true, mensaje: `Empleada creada: ${datos.nombreCompleto}` }
  }

  const cambiarActivo = async (id: string, activo: boolean) => {
    await supabase.from('empleadas').update({ activo }).eq('id', id)
    await cargar()
  }

  return { empleadas, cargando, guardando, crear, cambiarActivo }
}