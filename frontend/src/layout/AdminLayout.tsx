import { Marco } from './Marco'
import { ADMIN_NAV_ITEMS } from '../config/adminNav'

export function AdminLayout() {
  return <Marco items={ADMIN_NAV_ITEMS} tituloPorDefecto="Panel de administración" colapsable />
}
