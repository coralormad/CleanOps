import { createContext, useContext } from 'react'

export type Rol = 'empleada' | 'supervisor' | 'gerencia' | 'cliente'

export interface PerfilAuth {
  id: string
  nombreCompleto: string
  rol: Rol
}

export interface AuthContextValue {
  perfil: PerfilAuth | null
  cargando: boolean
  iniciarSesion: (email: string, password: string) => Promise<Error | null>
  cerrarSesion: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider')
  }
  return context
}