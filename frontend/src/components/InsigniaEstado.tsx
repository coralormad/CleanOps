// Estado de un fichaje, justificante o solicitud, con el mismo aspecto en toda la app
const COLORES: Record<string, string> = {
  aprobado: 'bg-success-bg text-success',
  aprobada: 'bg-primary/10 text-primary',
  entregada: 'bg-success-bg text-success',
  rechazado: 'bg-danger-bg text-danger',
  rechazada: 'bg-danger-bg text-danger',
}

export function InsigniaEstado({ estado }: { estado: string }) {
  return (
    <span className={`inline-block shrink-0 whitespace-nowrap text-xs px-2.5 py-1 rounded-full font-medium first-letter:uppercase ${COLORES[estado] ?? 'bg-warning-bg text-warning'}`}>
      {estado}
    </span>
  )
}
