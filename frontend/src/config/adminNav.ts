import type { LucideIcon } from 'lucide-react'
import { LayoutDashboard, Users, Clock, CalendarClock, FileBarChart, Settings, PackagePlus, Scale, CircleHelp, Radio } from 'lucide-react'

export interface AdminNavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/en-vivo', label: 'En vivo', icon: Radio },
  { to: '/admin/empleadas', label: 'Empleadas', icon: Users },
  { to: '/admin/fichajes', label: 'Control de Fichajes', icon: Clock },
  { to: '/admin/solicitudes', label: 'Solicitudes', icon: CalendarClock },
  { to: '/admin/reposicion', label: 'Reposición', icon: PackagePlus },
  { to: '/admin/precios', label: 'Precios', icon: Scale },
  { to: '/admin/informes', label: 'Informes', icon: FileBarChart },
  { to: '/admin/configuracion', label: 'Configuración', icon: Settings },
  { to: '/admin/ayuda', label: 'Ayuda', icon: CircleHelp },
]