import type { TurnoConDetalle } from '../hooks/useTurnos'

export interface FichajeBase {
  empleada_id: string
  ubicacion_id: string
  tipo: 'entrada' | 'salida'
  fecha_hora_dispositivo: string
}

export type TipoIncidencia = 'sin_entrada' | 'retraso' | 'salida_anticipada'

export interface Incidencia {
  clave: string
  fecha: string
  empleadaId: string
  empleadaNombre: string
  ubicacionNombre: string
  horario: string
  tipo: TipoIncidencia
  minutos: number
}

export const ETIQUETA_INCIDENCIA: Record<TipoIncidencia, string> = {
  sin_entrada: 'No ha fichado',
  retraso: 'Entrada tardía',
  salida_anticipada: 'Salida anticipada',
}

export const GRACIA_ENTRADA_MIN = 10 // minutos de margen antes de contar un retraso
export const TOLERANCIA_SALIDA_MIN = 10 // minutos de margen antes de contar una salida anticipada
const VENTANA_PREVIA_MIN = 60 // una entrada se asocia al turno si llega hasta 1 h antes del inicio

const MIN = 60_000

// Fechas YYYY-MM-DD entre desde y hasta (ambas incluidas)
function fechasEnRango(desde: string, hasta: string): string[] {
  const fechas: string[] = []
  const cursor = new Date(desde + 'T12:00:00')
  const fin = new Date(hasta + 'T12:00:00')
  while (cursor <= fin) {
    fechas.push(cursor.toISOString().slice(0, 10))
    cursor.setDate(cursor.getDate() + 1)
  }
  return fechas
}

// Día de la semana ISO (1 = lunes ... 7 = domingo), igual que en turnos.dia_semana
function diaSemanaISO(fecha: string): number {
  const d = new Date(fecha + 'T12:00:00').getDay()
  return d === 0 ? 7 : d
}

// Compara los turnos planificados con los fichajes reales de cada día del periodo.
// Un turno solo se evalúa cuando ya ha pasado la hora de inicio más el margen (`ahora`).
export function detectarIncidencias(
  turnos: TurnoConDetalle[],
  fichajes: FichajeBase[],
  desde: string,
  hasta: string,
  ahora: Date,
): Incidencia[] {
  const resultado: Incidencia[] = []

  for (const fecha of fechasEnRango(desde, hasta)) {
    const dia = diaSemanaISO(fecha)
    for (const turno of turnos) {
      if (turno.dia_semana !== dia) continue

      const inicio = new Date(`${fecha}T${turno.hora_inicio}`)
      const fin = new Date(`${fecha}T${turno.hora_fin}`)
      if (fin <= inicio) fin.setDate(fin.getDate() + 1) // turno que cruza medianoche
      if (inicio.getTime() + GRACIA_ENTRADA_MIN * MIN > ahora.getTime()) continue

      const mios = fichajes.filter((f) => f.empleada_id === turno.empleada_id && f.ubicacion_id === turno.ubicacion_id)
      const entradas = mios
        .filter((f) => f.tipo === 'entrada')
        .map((f) => new Date(f.fecha_hora_dispositivo).getTime())
        .filter((t) => t >= inicio.getTime() - VENTANA_PREVIA_MIN * MIN && t <= fin.getTime())
        .sort((a, b) => a - b)

      const base = {
        clave: `${turno.id}-${fecha}`,
        fecha,
        empleadaId: turno.empleada_id,
        empleadaNombre: turno.empleadas?.nombre_completo ?? 'Empleada',
        ubicacionNombre: turno.ubicaciones_portales?.nombre ?? 'Edificio',
        horario: `${turno.hora_inicio.slice(0, 5)}-${turno.hora_fin.slice(0, 5)}`,
      }

      if (entradas.length === 0) {
        resultado.push({ ...base, tipo: 'sin_entrada', minutos: 0 })
        continue
      }

      const entrada = entradas[0]
      const retraso = (entrada - inicio.getTime()) / MIN
      if (retraso > GRACIA_ENTRADA_MIN) {
        resultado.push({ ...base, tipo: 'retraso', minutos: Math.round(retraso) })
      }

      // Solo tiene sentido comprobar la salida cuando el turno ya ha terminado
      if (ahora.getTime() < fin.getTime()) continue
      const salidas = mios
        .filter((f) => f.tipo === 'salida')
        .map((f) => new Date(f.fecha_hora_dispositivo).getTime())
        .filter((t) => t >= entrada && t <= fin.getTime() + 2 * 60 * MIN)
      const ultimaSalida = salidas.length > 0 ? Math.max(...salidas) : null
      if (ultimaSalida !== null && (fin.getTime() - ultimaSalida) / MIN > TOLERANCIA_SALIDA_MIN) {
        resultado.push({ ...base, tipo: 'salida_anticipada', minutos: Math.round((fin.getTime() - ultimaSalida) / MIN) })
      }
    }
  }

  return resultado.sort((a, b) => b.fecha.localeCompare(a.fecha) || a.empleadaNombre.localeCompare(b.empleadaNombre))
}
