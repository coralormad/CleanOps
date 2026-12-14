import { haversineDistanceMeters } from './geoValidation'

export interface Punto {
  id: string
  nombre: string
  latitud: number
  longitud: number
}

// Ordena las paradas por vecino más cercano partiendo del origen (heurística suficiente para pocas tiendas).
export function ordenarParadas(origen: Punto, paradas: Punto[]): Punto[] {
  const restantes = [...paradas]
  const orden: Punto[] = []
  let actual = origen
  while (restantes.length > 0) {
    let mejor = 0
    let mejorDistancia = Infinity
    restantes.forEach((p, i) => {
      const d = haversineDistanceMeters(actual.latitud, actual.longitud, p.latitud, p.longitud)
      if (d < mejorDistancia) {
        mejorDistancia = d
        mejor = i
      }
    })
    actual = restantes.splice(mejor, 1)[0]
    orden.push(actual)
  }
  return orden
}

export interface RutaCalculada {
  trazado: [number, number][]
  distanciaMetros: number
  porCarretera: boolean
}

// Ruta por carretera con OSRM público; si falla (red, límite de uso) se dibuja en línea recta.
export async function calcularRuta(puntos: Punto[]): Promise<RutaCalculada> {
  const rectas = (): RutaCalculada => {
    let distancia = 0
    for (let i = 1; i < puntos.length; i++) {
      distancia += haversineDistanceMeters(puntos[i - 1].latitud, puntos[i - 1].longitud, puntos[i].latitud, puntos[i].longitud)
    }
    return { trazado: puntos.map((p) => [p.latitud, p.longitud]), distanciaMetros: distancia, porCarretera: false }
  }

  if (puntos.length < 2) return rectas()

  try {
    const coords = puntos.map((p) => p.longitud + ',' + p.latitud).join(';')
    const res = await fetch('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=full&geometries=geojson')
    if (!res.ok) return rectas()
    const data = await res.json()
    const ruta = data.routes?.[0]
    if (!ruta) return rectas()
    return {
      trazado: (ruta.geometry.coordinates as [number, number][]).map(([lon, lat]) => [lat, lon]),
      distanciaMetros: ruta.distance,
      porCarretera: true,
    }
  } catch {
    return rectas()
  }
}

export interface OfertaProducto {
  productoId: string
  proveedorId: string
  precio: number
}

export interface ProveedorRuta {
  id: string
  nombre: string
  latitud: number | null
  longitud: number | null
}

export interface LineaCompra {
  productoId: string
  proveedorId: string
  precio: number
}

export interface PlanCompra {
  lineas: LineaCompra[]
  paradas: Punto[]
  precioTotal: number
  distanciaMetros: number
  costeViaje: number
  costeTotal: number
}

export interface ResultadoOptimizacion {
  optimo: PlanCompra | null
  masBarato: PlanCompra | null
  sinPrecio: string[]
  truncado: boolean
}

const MAX_PARADAS_CANDIDATAS = 12

function distanciaRuta(origen: Punto, paradas: Punto[]): number {
  let total = 0
  let actual = origen
  for (const p of paradas) {
    total += haversineDistanceMeters(actual.latitud, actual.longitud, p.latitud, p.longitud)
    actual = p
  }
  return total
}

// Asigna cada producto al proveedor más barato entre los disponibles y construye el plan resultante.
function construirPlan(
  origen: Punto,
  productoIds: string[],
  ofertas: OfertaProducto[],
  disponibles: Set<string>,
  puntos: Map<string, Punto>,
  costePorKm: number,
): PlanCompra | null {
  const lineas: LineaCompra[] = []
  for (const productoId of productoIds) {
    let mejor: OfertaProducto | null = null
    for (const o of ofertas) {
      if (o.productoId !== productoId || !disponibles.has(o.proveedorId)) continue
      if (!mejor || o.precio < mejor.precio) mejor = o
    }
    if (!mejor) return null
    lineas.push({ productoId, proveedorId: mejor.proveedorId, precio: mejor.precio })
  }

  const usados = new Map<string, Punto>()
  for (const l of lineas) {
    const punto = puntos.get(l.proveedorId)
    if (punto) usados.set(punto.id, punto)
  }
  const paradas = ordenarParadas(origen, [...usados.values()])
  const distanciaMetros = distanciaRuta(origen, paradas)
  const precioTotal = lineas.reduce((suma, l) => suma + l.precio, 0)
  const costeViaje = (distanciaMetros / 1000) * costePorKm
  return { lineas, paradas, precioTotal, distanciaMetros, costeViaje, costeTotal: precioTotal + costeViaje }
}

// Elige qué proveedores visitar minimizando precio total + coste por km × distancia.
// Los proveedores sin coordenadas (online) no implican parada. Con costePorKm = 0 coincide con "el más barato de cada producto".
export function optimizarCompra(
  origen: Punto,
  productoIds: string[],
  ofertas: OfertaProducto[],
  proveedores: ProveedorRuta[],
  costePorKm: number,
): ResultadoOptimizacion {
  const idsProveedor = new Set(proveedores.map((p) => p.id))
  const ofertasValidas = ofertas.filter((o) => idsProveedor.has(o.proveedorId))
  const conPrecio = productoIds.filter((id) => ofertasValidas.some((o) => o.productoId === id))
  const sinPrecio = productoIds.filter((id) => !conPrecio.includes(id))

  if (conPrecio.length === 0) return { optimo: null, masBarato: null, sinPrecio, truncado: false }

  const puntos = new Map<string, Punto>()
  for (const p of proveedores) {
    if (p.latitud != null && p.longitud != null) {
      puntos.set(p.id, { id: p.id, nombre: p.nombre, latitud: p.latitud, longitud: p.longitud })
    }
  }
  const online = proveedores.filter((p) => !puntos.has(p.id)).map((p) => p.id)

  const relevantes = new Set(ofertasValidas.filter((o) => conPrecio.includes(o.productoId)).map((o) => o.proveedorId))
  const candidatos = [...puntos.values()]
    .filter((p) => relevantes.has(p.id))
    .sort(
      (a, b) =>
        haversineDistanceMeters(origen.latitud, origen.longitud, a.latitud, a.longitud) -
        haversineDistanceMeters(origen.latitud, origen.longitud, b.latitud, b.longitud),
    )
  const truncado = candidatos.length > MAX_PARADAS_CANDIDATAS
  const paradasCandidatas = candidatos.slice(0, MAX_PARADAS_CANDIDATAS)

  const base = new Set(online)
  const todos = new Set([...base, ...paradasCandidatas.map((p) => p.id)])
  const masBarato = construirPlan(origen, conPrecio, ofertasValidas, todos, puntos, costePorKm)

  let optimo: PlanCompra | null = null
  const n = paradasCandidatas.length
  for (let mascara = 0; mascara < 1 << n; mascara++) {
    const disponibles = new Set(base)
    for (let i = 0; i < n; i++) if (mascara & (1 << i)) disponibles.add(paradasCandidatas[i].id)
    const plan = construirPlan(origen, conPrecio, ofertasValidas, disponibles, puntos, costePorKm)
    if (plan && (!optimo || plan.costeTotal < optimo.costeTotal - 1e-9)) optimo = plan
  }

  return { optimo, masBarato, sinPrecio, truncado }
}
