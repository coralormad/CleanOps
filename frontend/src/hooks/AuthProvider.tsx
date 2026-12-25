import { useEffect, useState, useCallback, type ReactNode } from 'react'
import { supabase } from '../lib/supabaseClient'
import { AuthContext, type PerfilAuth } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<PerfilAuth | null>(null)
  const [cargando, setCargando] = useState(true)

  const cargarPerfil = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('empleadas')
      .select('id, nombre_completo, rol, activo')
      .eq('id', userId)
      .single()

    if (error || !data) {
      // Sin perfil de empleada: puede ser una cuenta de cliente (portal de solo lectura)
      const { data: acceso } = await supabase.from('cliente_accesos').select('cliente').eq('usuario_id', userId).maybeSingle()
      setPerfil(acceso ? { id: userId, nombreCompleto: acceso.cliente, rol: 'cliente' } : null)
      return
    }

    if (!data.activo) {
      await supabase.auth.signOut()
      setPerfil(null)
      return
    }

    setPerfil({
      id: data.id,
      nombreCompleto: data.nombre_completo,
      rol: data.rol,
    })
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        cargarPerfil(session.user.id).finally(() => setCargando(false))
      } else {
        setCargando(false)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setCargando(true)
        cargarPerfil(session.user.id).finally(() => setCargando(false))
      } else {
        if (navigator.onLine) {
          setPerfil(null)
        }
        setCargando(false)
      }
    })

    return () => listener.subscription.unsubscribe()
  }, [cargarPerfil])

  const iniciarSesion = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error
  }

  const cerrarSesion = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ perfil, cargando, iniciarSesion, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  )
}
