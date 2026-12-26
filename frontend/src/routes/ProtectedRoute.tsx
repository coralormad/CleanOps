import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth, type Rol } from '../hooks/useAuth'

interface Props {
  children: ReactNode
  rolesPermitidos?: Rol[]
}

export function ProtectedRoute({ children, rolesPermitidos }: Props) {
  const { perfil, cargando } = useAuth()
  const location = useLocation()

  if (cargando) return <p role="status" className="min-h-dvh grid place-items-center text-sm text-muted">Cargando…</p>
  // Se recuerda la ruta pedida para volver a ella tras iniciar sesión (p. ej. el enlace de una notificación)
  if (!perfil) return <Navigate to="/login" replace state={{ desde: location.pathname + location.search }} />

  if (rolesPermitidos && !rolesPermitidos.includes(perfil.rol)) {
    const destino = perfil.rol === 'empleada' ? '/' : perfil.rol === 'cliente' ? '/cliente' : '/admin/dashboard'
    return <Navigate to={destino} replace />
  }

  return children
}