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
  gastoEnvio: number
  envioGratisDesde: number | null
}

export interface LineaCompra {
  productoId: string
  proveedorId: string
  precio: number
}

export interface PedidoOnline {
  proveedorId: string
  subtotal: number
  envio: number
  faltaParaEnvioGratis: number | null
}

export interface PlanCompra {
  lineas: LineaCompra[]
  paradas: Punto[]
  pedidosOnline: PedidoOnline[]
  precioTotal: number
  envioTotal: number
  distanciaMetros: number
  costeViaje: number
  costeTotal: number
  ahorroPorReparto: number
}

export interface ResultadoOptimizacion {
  optimo: PlanCompra | null
  masBarato: PlanCompra | null
  soloPresencial: PlanCompra | null
  soloOnline: PlanCompra | null
  sinPrecio: string[]
  truncado: boolean
}

const MAX_TIENDAS = 10
const MAX_ONLINE = 4

function distanciaRuta(origen: Punto, paradas: Punto[]): number {
  let total = 0
  let actual = origen
  for (const p of paradas) {
    total += haversineDistanceMeters(actual.latitud, actual.longitud, p.latitud, p.longitud)
    actual = p
  }
  // Vuelta al portal de salida (solo si hay alguna parada).
  if (paradas.length > 0) total += haversineDistanceMeters(actual.latitud, actual.longitud, origen.latitud, origen.longitud)
  return total
}

interface Contexto {
  origen: Punto
  productoIds: string[]
  ofertas: OfertaProducto[]
  puntos: Map<string, Punto>
  online: Map<string, ProveedorRuta>
  costePorKm: number
}

// Asigna cada producto al proveedor más barato entre los disponibles y calcula precio, envío y desplazamiento.
// Si se indica `asignacion`, esos productos se compran obligatoriamente en el proveedor señalado.
function construirPlan(ctx: Contexto, disponibles: Set<string>, asignacion?: Map<string, string>): PlanCompra | null {
  const lineas: LineaCompra[] = []
  for (const productoId of ctx.productoIds) {
    let mejor: OfertaProducto | null = null
    const forzado = asignacion?.get(productoId)
    for (const o of ctx.ofertas) {
      if (o.productoId !== productoId) continue
      if (forzado ? o.proveedorId !== forzado : !disponibles.has(o.proveedorId)) continue
      if (!mejor || o.precio < mejor.precio) mejor = o
    }
    if (!mejor) return null
    lineas.push({ productoId, proveedorId: mejor.proveedorId, precio: mejor.precio })
  }

  const usados = new Map<string, Punto>()
  const subtotales = new Map<string, number>()
  for (const l of lineas) {
    const punto = ctx.puntos.get(l.proveedorId)
    if (punto) usados.set(punto.id, punto)
    else subtotales.set(l.proveedorId, (subtotales.get(l.proveedorId) ?? 0) + l.precio)
  }

  const pedidosOnline: PedidoOnline[] = [...subtotales].map(([proveedorId, subtotal]) => {
    const prov = ctx.online.get(proveedorId)
    const umbral = prov?.envioGratisDesde ?? null
    const gratis = umbral != null && subtotal >= umbral
    return {
      proveedorId,
      subtotal,
      envio: gratis ? 0 : (prov?.gastoEnvio ?? 0),
      faltaParaEnvioGratis: umbral != null && !gratis ? umbral - subtotal : null,
    }
  })

  const paradas = ordenarParadas(ctx.origen, [...usados.values()])
  const distanciaMetros = distanciaRuta(ctx.origen, paradas)
  const precioTotal = lineas.reduce((suma, l) => suma + l.precio, 0)
  const envioTotal = pedidosOnline.reduce((suma, p) => suma + p.envio, 0)
  const costeViaje = (distanciaMetros / 1000) * ctx.costePorKm
  return {
    lineas, paradas, pedidosOnline, precioTotal, envioTotal, distanciaMetros, costeViaje,
    costeTotal: precioTotal + envioTotal + costeViaje,
    ahorroPorReparto: 0,
  }
}

// Mejor plan usando solo proveedores del conjunto `pool` (se prueban todos sus subconjuntos).
function mejorPlan(ctx: Contexto, pool: string[]): PlanCompra | null {
  let mejor: PlanCompra | null = null
  for (let mascara = 0; mascara < 1 << pool.length; mascara++) {
    const disponibles = new Set<string>()
    for (let i = 0; i < pool.length; i++) if (mascara & (1 << i)) disponibles.add(pool[i])
    const plan = construirPlan(ctx, disponibles)
    if (plan && (!mejor || plan.costeTotal < mejor.costeTotal - 1e-9)) mejor = plan
  }
  return mejor
}

// Intenta repartir la compra para que un pedido online alcance el envío gratis:
// mueve a ese proveedor los productos que menos encarecen la compra y se queda con el cambio solo si baja el coste total.
function completarEnvioGratis(ctx: Contexto, inicial: PlanCompra | null): PlanCompra | null {
  if (!inicial) return null
  let actual = inicial

  for (let ronda = 0; ronda < 3; ronda++) {
    let mejorado: PlanCompra | null = null

    for (const pedido of actual.pedidosOnline) {
      if (pedido.envio <= 0 || pedido.faltaParaEnvioGratis == null) continue
      const umbral = ctx.online.get(pedido.proveedorId)?.envioGratisDesde
      if (umbral == null) continue

      const asignacion = new Map(actual.lineas.map((l) => [l.productoId, l.proveedorId]))
      const precioActual = new Map(actual.lineas.map((l) => [l.productoId, l.precio]))
      const candidatos = ctx.ofertas
        .filter((o) => o.proveedorId === pedido.proveedorId && precioActual.has(o.productoId) && asignacion.get(o.productoId) !== pedido.proveedorId)
        .map((o) => ({ ...o, sobrecoste: o.precio - (precioActual.get(o.productoId) ?? o.precio) }))
        .sort((a, b) => a.sobrecoste / a.precio - b.sobrecoste / b.precio)

      let subtotal = pedido.subtotal
      for (const c of candidatos) {
        if (subtotal >= umbral) break
        asignacion.set(c.productoId, pedido.proveedorId)
        subtotal += c.precio
      }
      if (subtotal < umbral) continue

      const plan = construirPlan(ctx, new Set(asignacion.values()), asignacion)
      if (plan && plan.costeTotal < actual.costeTotal - 1e-9 && (!mejorado || plan.costeTotal < mejorado.costeTotal)) {
        mejorado = plan
      }
    }

    if (!mejorado) break
    actual = mejorado
  }

  if (actual === inicial) return inicial
  return { ...actual, ahorroPorReparto: inicial.costeTotal - actual.costeTotal }
}

// Decide dónde comprar cada producto minimizando precio + envíos online + coste por km × distancia.
// Los proveedores sin coordenadas (online) no implican parada, pero pueden tener gasto de envío.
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

  if (conPrecio.length === 0) {
    return { optimo: null, masBarato: null, soloPresencial: null, soloOnline: null, sinPrecio, truncado: false }
  }

  const puntos = new Map<string, Punto>()
  const online = new Map<string, ProveedorRuta>()
  for (const p of proveedores) {
    if (p.latitud != null && p.longitud != null) {
      puntos.set(p.id, { id: p.id, nombre: p.nombre, latitud: p.latitud, longitud: p.longitud })
    } else {
      online.set(p.id, p)
    }
  }

  const relevantes = new Set(ofertasValidas.filter((o) => conPrecio.includes(o.productoId)).map((o) => o.proveedorId))
  const todasTiendas = [...puntos.values()]
    .filter((p) => relevantes.has(p.id))
    .sort(
      (a, b) =>
        haversineDistanceMeters(origen.latitud, origen.longitud, a.latitud, a.longitud) -
        haversineDistanceMeters(origen.latitud, origen.longitud, b.latitud, b.longitud),
    )
  const todasOnline = [...online.keys()].filter((id) => relevantes.has(id))
  const truncado = todasTiendas.length > MAX_TIENDAS || todasOnline.length > MAX_ONLINE

  const tiendas = todasTiendas.slice(0, MAX_TIENDAS).map((p) => p.id)
  const onlineIds = todasOnline.slice(0, MAX_ONLINE)

  const ctx: Contexto = { origen, productoIds: conPrecio, ofertas: ofertasValidas, puntos, online, costePorKm }

  return {
    optimo: completarEnvioGratis(ctx, mejorPlan(ctx, [...tiendas, ...onlineIds])),
    masBarato: construirPlan(ctx, new Set([...tiendas, ...onlineIds])),
    soloPresencial: mejorPlan(ctx, tiendas),
    soloOnline: completarEnvioGratis(ctx, mejorPlan(ctx, onlineIds)),
    sinPrecio,
    truncado,
  }
}
