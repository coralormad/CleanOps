import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMap } from 'react-leaflet'
import type { LatLngBoundsExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Punto } from '../lib/rutaCompra'

interface Props {
  origen: Punto | null
  paradas: Punto[]
  trazado: [number, number][]
  otros: Punto[]
}

const COLOR_PRIMARY = '#1E4B5F'
const COLOR_SUCCESS = '#4A7C59'
const COLOR_MUTED = '#8A949B'

function AjustarVista({ puntos }: { puntos: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (puntos.length === 0) return
    if (puntos.length === 1) map.setView(puntos[0], 15)
    else map.fitBounds(puntos as LatLngBoundsExpression, { padding: [40, 40] })
  }, [map, puntos])
  return null
}

export default function MapaRuta({ origen, paradas, trazado, otros }: Props) {
  const puntos: [number, number][] = [
    ...(origen ? [[origen.latitud, origen.longitud] as [number, number]] : []),
    ...paradas.map((p) => [p.latitud, p.longitud] as [number, number]),
    ...otros.map((p) => [p.latitud, p.longitud] as [number, number]),
  ]

  return (
    <MapContainer center={[40.4168, -3.7038]} zoom={11} className="h-full w-full rounded-2xl z-0">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <AjustarVista puntos={puntos} />

      {trazado.length > 1 && <Polyline positions={trazado} pathOptions={{ color: COLOR_PRIMARY, weight: 4, opacity: 0.8 }} />}

      {otros.map((p) => (
        <CircleMarker key={p.id} center={[p.latitud, p.longitud]} radius={6} pathOptions={{ color: '#fff', weight: 2, fillColor: COLOR_MUTED, fillOpacity: 1 }}>
          <Popup>{p.nombre}</Popup>
        </CircleMarker>
      ))}

      {paradas.map((p, i) => (
        <CircleMarker key={p.id} center={[p.latitud, p.longitud]} radius={10} pathOptions={{ color: '#fff', weight: 2, fillColor: COLOR_SUCCESS, fillOpacity: 1 }}>
          <Popup><strong>{i + 1}. {p.nombre}</strong></Popup>
        </CircleMarker>
      ))}

      {origen && (
        <CircleMarker center={[origen.latitud, origen.longitud]} radius={11} pathOptions={{ color: '#fff', weight: 2, fillColor: COLOR_PRIMARY, fillOpacity: 1 }}>
          <Popup><strong>Salida: {origen.nombre}</strong></Popup>
        </CircleMarker>
      )}
    </MapContainer>
  )
}
