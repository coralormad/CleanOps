import type { EstadoReposicion, ReposicionConDetalle } from '../hooks/useReposiciones'

export interface ResumenReposicion {
  total: number
  porEstado: Record<EstadoReposicion, number>
  horasMediasResolucion: number | null
}

export interface FilaProducto {
  nombre: string
  unidad: string
  solicitudes: number
  unidades: number
}

export interface FilaPortal {
  nombre: string
  solicitudes: number
  pendientes: number
}

export interface FilaEmpleada {
  nombre: string
  solicitudes: number
  pendientes: number
  entregadas: number
  rechazadas: number
}

export function filtrarPorFechas(filas: ReposicionConDetalle[], desde: string, hasta: string): ReposicionConDetalle[] {
  return filas.filter((r) => {
    const dia = r.created_at.slice(0, 10)
    return dia >= desde && dia <= hasta
  })
}

export function resumir(filas: ReposicionConDetalle[]): ResumenReposicion {
  const porEstado: Record<EstadoReposicion, number> = { pendiente: 0, aprobada: 0, entregada: 0, rechazada: 0 }
  const duraciones: number[] = []
  for (const r of filas) {
    porEstado[r.estado] += 1
    if (r.resuelta_at) {
      const horas = (new Date(r.resuelta_at).getTime() - new Date(r.created_at).getTime()) / 3600000
      if (horas >= 0) duraciones.push(horas)
    }
  }
  return {
    total: filas.length,
    porEstado,
    horasMediasResolucion: duraciones.length ? duraciones.reduce((a, b) => a + b, 0) / duraciones.length : null,
  }
}

// Las cantidades solo se suman dentro de un mismo producto (cada uno tiene su propia unidad).
export function agruparPorProducto(filas: ReposicionConDetalle[]): FilaProducto[] {
  const mapa = new Map<string, FilaProducto>()
  for (const r of filas) {
    const nombre = r.productos?.nombre ?? 'Producto eliminado'
    const fila = mapa.get(nombre) ?? { nombre, unidad: r.productos?.unidad ?? 'ud.', solicitudes: 0, unidades: 0 }
    fila.solicitudes += 1
    fila.unidades += r.cantidad
    mapa.set(nombre, fila)
  }
  return [...mapa.values()].sort((a, b) => b.unidades - a.unidades)
}

export function agruparPorPortal(filas: ReposicionConDetalle[]): FilaPortal[] {
  const mapa = new Map<string, FilaPortal>()
  for (const r of filas) {
    const nombre = r.ubicaciones_portales?.nombre ?? 'Portal desconocido'
    const fila = mapa.get(nombre) ?? { nombre, solicitudes: 0, pendientes: 0 }
    fila.solicitudes += 1
    if (r.estado === 'pendiente') fila.pendientes += 1
    mapa.set(nombre, fila)
  }
  return [...mapa.values()].sort((a, b) => b.solicitudes - a.solicitudes)
}

export function agruparPorEmpleada(filas: ReposicionConDetalle[]): FilaEmpleada[] {
  const mapa = new Map<string, FilaEmpleada>()
  for (const r of filas) {
    const nombre = r.empleadas?.nombre_completo ?? 'Empleada desconocida'
    const fila = mapa.get(nombre) ?? { nombre, solicitudes: 0, pendientes: 0, entregadas: 0, rechazadas: 0 }
    fila.solicitudes += 1
    if (r.estado === 'pendiente') fila.pendientes += 1
    if (r.estado === 'entregada') fila.entregadas += 1
    if (r.estado === 'rechazada') fila.rechazadas += 1
    mapa.set(nombre, fila)
  }
  return [...mapa.values()].sort((a, b) => b.solicitudes - a.solicitudes)
}
