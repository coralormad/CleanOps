import { Marco } from './Marco'
import { EMPLOYEE_NAV_ITEMS } from '../config/employeeNav'

// Lo que se usa a diario queda al alcance del pulgar
const BARRA_INFERIOR = ['/fichar', '/horario', '/historial', '/reposicion']

export function EmployeeLayout() {
  return <Marco items={EMPLOYEE_NAV_ITEMS} tituloPorDefecto="Fichar" barraInferior={BARRA_INFERIOR} />
}
