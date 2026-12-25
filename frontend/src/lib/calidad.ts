// Porcentaje minimo de cumplimiento de la inspeccion semanal; por debajo se avisa al personal
export const UMBRAL_CALIDAD = 80

export interface ItemChecklist {
  clave: string
  descripcion: string
  requiereFoto: boolean
}

export interface ProductoChecklist {
  id: string
  nombre: string
  unidad: string
  activo: boolean
}

export interface ItemInspeccionBase {
  id: string
  texto: string
  requiere_foto: boolean
}

function fechaLocal(d: Date): string {
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mes}-${dia}`
}

// Lunes (YYYY-MM-DD) de la semana de la fecha dada, en hora local
export function lunesDeLaSemana(fecha: Date = new Date()): string {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  const dia = d.getDay() === 0 ? 7 : d.getDay()
  d.setDate(d.getDate() - (dia - 1))
  return fechaLocal(d)
}

// Checklist de un edificio: un ítem de stock por producto asignado + los ítems definidos por el admin
export function construirChecklist(productos: ProductoChecklist[], items: ItemInspeccionBase[]): ItemChecklist[] {
  const stock = productos
    .filter((p) => p.activo)
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map((p) => ({ clave: `producto:${p.id}`, descripcion: `Revisar stock de ${p.nombre} (${p.unidad})`, requiereFoto: false }))
  const propios = items.map((i) => ({ clave: `item:${i.id}`, descripcion: i.texto, requiereFoto: i.requiere_foto }))
  return [...stock, ...propios]
}

// Porcentaje de respuestas OK redondeado
export function puntuar(oks: boolean[]): number {
  if (oks.length === 0) return 0
  return Math.round((oks.filter(Boolean).length / oks.length) * 100)
}

export function bajoUmbral(puntuacion: number): boolean {
  return puntuacion < UMBRAL_CALIDAD
}
