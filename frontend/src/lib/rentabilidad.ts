export interface FilaRentabilidad {
  ubicacionId: string
  nombre: string
  cliente: string | null
  ingreso: number
  horas: number
  costePersonal: number
  costeMaterial: number
  margen: number
  margenPct: number | null
}

// Dias naturales entre dos fechas ISO (YYYY-MM-DD), ambas incluidas.
export function diasEnPeriodo(desde: string, hasta: string): number {
  const d = (new Date(hasta).getTime() - new Date(desde).getTime()) / 86400000
  return Math.max(0, Math.round(d) + 1)
}

// Ingreso del periodo = ingreso mensual prorrateado (mes medio de 30,4 dias).
export function ingresoProrrateado(ingresoMensual: number, dias: number): number {
  return (ingresoMensual * dias) / 30.4
}

export function calcularFila(p: {
  ubicacionId: string
  nombre: string
  cliente: string | null
  ingresoMensual: number
  costeHora: number
  horas: number
  costeMaterial: number
  dias: number
}): FilaRentabilidad {
  const ingreso = ingresoProrrateado(p.ingresoMensual, p.dias)
  const costePersonal = p.horas * p.costeHora
  const margen = ingreso - costePersonal - p.costeMaterial
  return {
    ubicacionId: p.ubicacionId,
    nombre: p.nombre,
    cliente: p.cliente,
    ingreso,
    horas: p.horas,
    costePersonal,
    costeMaterial: p.costeMaterial,
    margen,
    margenPct: ingreso > 0 ? (margen / ingreso) * 100 : null,
  }
}
