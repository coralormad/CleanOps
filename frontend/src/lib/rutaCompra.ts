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
