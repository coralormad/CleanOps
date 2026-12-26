import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LogOut, Menu, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { FondoAurora } from '../components/FondoAurora'
import { NotificationBell } from '../components/NotificationBell'
import { iniciales } from '../lib/formato'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Nombre abreviado para la barra inferior */
  corto?: string
}

interface Props {
  items: NavItem[]
  tituloPorDefecto: string
  /** Secciones que van en la barra inferior en móvil; el resto queda en "Más" */
  barraInferior?: string[]
  colapsable?: boolean
}

// Estructura común de trabajadoras y administración: menú lateral, cabecera y contenido
export function Marco({ items, tituloPorDefecto, barraInferior, colapsable = false }: Props) {
  const { perfil, cerrarSesion } = useAuth()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(false)
  const [colapsado, setColapsado] = useState(false)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const origenRef = useRef<HTMLElement | null>(null)

  const titulo = items.find((i) => pathname.startsWith(i.to))?.label ?? tituloPorDefecto
  const enBarra = items.filter((i) => barraInferior?.includes(i.to))
  const enMas = enBarra.length > 0 && !enBarra.some((i) => pathname.startsWith(i.to))

  const abrir = () => {
    origenRef.current = document.activeElement as HTMLElement | null
    setAbierto(true)
  }
  const cerrar = () => setAbierto(false)

  useEffect(() => {
    if (!abierto) return
    cerrarRef.current?.focus()
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false)
    }
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.removeEventListener('keydown', alTeclear)
      origenRef.current?.focus()
    }
  }, [abierto])

  return (
    <div className="min-h-dvh flex">
      <FondoAurora />

      {/* Fondo oscuro tras el cajón en móvil */}
      <div
        onClick={cerrar}
        aria-hidden="true"
        className={`lg:hidden fixed inset-0 z-40 bg-ink/45 transition-opacity duration-200 ${abierto ? '' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Cerrado queda "invisible" para que el teclado no entre en enlaces que no se ven */}
      <aside
        data-cajon-abierto={abierto || undefined}
        className={`cajon fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#f7fafc] border-r border-black/5 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]
          ease-cajon ${abierto ? 'translate-x-0 transition-[translate] duration-300' : '-translate-x-full invisible transition-[translate,visibility] duration-200'}
          lg:visible lg:translate-x-0 lg:sticky lg:top-0 lg:z-30 lg:h-dvh lg:shrink-0 lg:transition-none ${colapsado ? 'lg:w-20' : 'lg:w-64'}`}
      >
        <div className={`flex items-center gap-2.5 h-16 px-4 border-b border-black/5 ${colapsado ? 'lg:justify-center' : ''}`}>
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <span className="font-display font-extrabold text-white text-sm">V</span>
          </div>
          <span className={`font-display font-bold text-ink text-sm ${colapsado ? 'lg:hidden' : ''}`}>Vite Servicios</span>
          <button ref={cerrarRef} onClick={cerrar} className="lg:hidden ml-auto w-11 h-11 -mr-2 grid place-items-center rounded-full text-muted" aria-label="Cerrar menú">
            <X size={20} />
          </button>
        </div>

        <nav aria-label="Principal" className="flex-1 overflow-y-auto overscroll-contain py-4 px-3 space-y-1">
          {items.map(({ to, label, icon: Icono }) => (
            <NavLink
              key={to}
              to={to}
              onClick={cerrar}
              title={colapsado ? label : undefined}
              aria-label={colapsado ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${colapsado ? 'lg:justify-center' : ''} ${
                  isActive ? 'bg-primary text-white' : 'text-ink hover:bg-black/5'
                }`
              }
            >
              <Icono size={18} aria-hidden="true" className="shrink-0" />
              <span className={colapsado ? 'lg:hidden' : ''}>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-black/5 p-3 space-y-1">
          <p className={`px-3 text-xs text-muted truncate ${colapsado ? 'lg:hidden' : ''}`}>{perfil?.nombreCompleto}</p>
          <button
            onClick={cerrarSesion}
            aria-label={colapsado ? 'Cerrar sesión' : undefined}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-danger hover:bg-danger-bg ${colapsado ? 'lg:justify-center' : ''}`}
          >
            <LogOut size={18} aria-hidden="true" className="shrink-0" />
            <span className={colapsado ? 'lg:hidden' : ''}>Cerrar sesión</span>
          </button>
        </div>

        {colapsable && (
          <button
            onClick={() => setColapsado((v) => !v)}
            className="hidden lg:flex items-center justify-center absolute -right-3 top-[4.75rem] w-6 h-6 min-h-0 rounded-full bg-[#fff] border border-black/10 text-muted hover:text-ink"
            aria-label={colapsado ? 'Expandir menú' : 'Colapsar menú'}
          >
            {colapsado ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 border-b border-black/5 bg-[#f7fafc]/90 backdrop-blur-lg pt-[env(safe-area-inset-top)]">
          <div className="h-14 lg:h-16 flex items-center gap-2 px-4 lg:px-8">
            {enBarra.length === 0 && (
              <button onClick={abrir} className="lg:hidden w-11 h-11 -ml-2.5 grid place-items-center rounded-full text-ink" aria-label="Abrir menú">
                <Menu size={20} />
              </button>
            )}
            <h1 className="font-display font-bold text-ink text-lg truncate">{titulo}</h1>
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell empleadaId={perfil?.id} rol={perfil?.rol} />
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center" aria-hidden="true">
                {iniciales(perfil?.nombreCompleto)}
              </div>
            </div>
          </div>
        </header>

        <main className={`flex-1 p-4 sm:p-6 lg:p-8 ${enBarra.length > 0 ? 'max-lg:pb-[calc(6rem+env(safe-area-inset-bottom))]' : ''}`}>
          <Outlet />
        </main>
      </div>

      {enBarra.length > 0 && (
        <nav aria-label="Accesos rápidos" className="lg:hidden fixed inset-x-0 bottom-0 z-30 flex border-t border-black/10 bg-[#f7fafc]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
          {enBarra.map(({ to, label, corto, icon: Icono }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex-1 min-w-0 flex flex-col items-center justify-center gap-1 h-16 text-xs font-medium select-none ${isActive ? 'text-primary' : 'text-muted'}`}>
              {({ isActive }) => (
                <>
                  <span className={`px-4 py-1 rounded-full ${isActive ? 'bg-primary/10' : ''}`}><Icono size={20} aria-hidden="true" /></span>
                  <span className="truncate max-w-full">{corto ?? label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button onClick={abrir} aria-expanded={abierto} className={`sin-pulso flex-1 min-w-0 flex flex-col items-center justify-center gap-1 h-16 text-xs font-medium ${enMas ? 'text-primary' : 'text-muted'}`}>
            <span className={`px-4 py-1 rounded-full ${enMas ? 'bg-primary/10' : ''}`}><Menu size={20} aria-hidden="true" /></span>
            Más
          </button>
        </nav>
      )}
    </div>
  )
}
