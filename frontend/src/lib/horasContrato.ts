// Horas contratadas = turnos planificados (patron semanal) prorrateados al periodo. No usa fichajes.
export interface TurnoContrato {
  empleadaId: string
  empleadaNombre: string
  ubicacionId: string
  ubicacionNombre: string
  dia_semana: number
  hora_inicio: string
  hora_fin: string
}

// Duracion en horas de un turno; si termina antes de empezar, cruza medianoche
export function horasDelTurno(inicio: string, fin: string): number {
  const [h1, m1] = inicio.split(':').map(Number)
  const [h2, m2] = fin.split(':').map(Number)
  let minutos = h2 * 60 + m2 - (h1 * 60 + m1)
  if (minutos <= 0) minutos += 24 * 60
  return minutos / 60
}

export function horasSemanales(turnos: TurnoContrato[]): number {
  return turnos.reduce((total, t) => total + horasDelTurno(t.hora_inicio, t.hora_fin), 0)
}

// Horas del periodo de N dias: el patron semanal se reparte por dias (7 dias = 1 semana)
export function horasEnPeriodo(turnos: TurnoContrato[], dias: number): number {
  return (horasSemanales(turnos) * dias) / 7
}

export function diasDelMes(anio: number, mes: number): number {
  return new Date(anio, mes + 1, 0).getDate()
}
