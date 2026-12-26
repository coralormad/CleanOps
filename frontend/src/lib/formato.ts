export function formatearFechaHora(iso: string | null): string {
  if (!iso) return 'Sin cerrar'
  const d = new Date(iso)
  return d.toLocaleDateString('es-ES') + ' ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
}
export function formatearHoras(horas: number): string {
  const totalMinutos = Math.round(horas * 60)
  const h = Math.floor(totalMinutos / 60)
  const m = totalMinutos % 60
  if (h === 0) return m + 'm'
  if (m === 0) return h + 'h'
  return h + 'h ' + m + 'm'
}

export function iniciales(nombre: string | undefined): string {
  return (nombre ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => [...p][0] ?? '')
    .join('')
    .toUpperCase()
}

// Fecha suelta 'AAAA-MM-DD', sin que la zona horaria la mueva de día
export function formatearDia(dia: string): string {
  return new Date(dia + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
}
