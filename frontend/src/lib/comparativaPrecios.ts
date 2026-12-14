export interface PrecioTramo {
  id: string
  producto_id: string
  proveedor_id: string
  precio_unitario: number
  cantidad_minima: number
}

export interface RangoPrecio {
  id: string
  nombre: string
  precio_min: number
  precio_max: number | null
}

export interface OfertaProveedor {
  proveedorId: string
  precio: number
  cantidadMinima: number
  // false si el consumo mensual no alcanza ni el primer tramo del proveedor
  alcanzaMinimo: boolean
  costeMensual: number | null
}

export interface EvaluacionProducto {
  ofertas: OfertaProveedor[]
  mejor: OfertaProveedor | null
  sinConsumo: boolean
}

// Para cada proveedor aplica el tramo mas barato que el consumo mensual alcanza.
// Sin datos de consumo se compara el precio base (primer tramo). Mejor oferta = precio unitario mas bajo.
export function evaluarProducto(precios: PrecioTramo[], consumoMensual: number): EvaluacionProducto {
  const sinConsumo = consumoMensual <= 0
  const porProveedor = new Map<string, PrecioTramo[]>()
  for (const p of precios) porProveedor.set(p.proveedor_id, [...(porProveedor.get(p.proveedor_id) ?? []), p])

  const ofertas: OfertaProveedor[] = []
  for (const [proveedorId, tramos] of porProveedor) {
    const ordenados = [...tramos].sort((a, b) => a.cantidad_minima - b.cantidad_minima)
    const base = ordenados[0]
    const aplicables = sinConsumo ? [base] : ordenados.filter((t) => t.cantidad_minima <= consumoMensual)
    const alcanzaMinimo = aplicables.length > 0
    const elegido = alcanzaMinimo ? aplicables.reduce((m, t) => (t.precio_unitario < m.precio_unitario ? t : m)) : base
    ofertas.push({
      proveedorId,
      precio: elegido.precio_unitario,
      cantidadMinima: elegido.cantidad_minima,
      alcanzaMinimo,
      costeMensual: sinConsumo ? null : consumoMensual * elegido.precio_unitario,
    })
  }

  const validas = ofertas.filter((o) => o.alcanzaMinimo)
  const mejor = validas.length > 0 ? validas.reduce((m, o) => (o.precio < m.precio ? o : m)) : null
  ofertas.sort((a, b) => a.precio - b.precio)
  return { ofertas, mejor, sinConsumo }
}

export function rangoDePrecio(precio: number, rangos: RangoPrecio[]): RangoPrecio | null {
  return rangos.find((r) => precio >= r.precio_min && (r.precio_max === null || precio < r.precio_max)) ?? null
}

export const formatoEuros = (n: number) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 })
