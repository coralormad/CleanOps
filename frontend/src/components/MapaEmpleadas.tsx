import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Circle, CircleMarker, Popup, useMap } from 'react-leaflet'
import type { LatLngBoundsExpression } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { PosicionEmpleada } from '../hooks/useMapaEmpleadas'
import type { Ubicacion } from '../hooks/useUbicaciones'

interface Props {
  posiciones: PosicionEmpleada[]
  ubicaciones: Ubicacion[]
  seleccionada: string | null
}

const COLOR_PRIMARY = '#1E4B5F'
const COLOR_SUCCESS = '#4A7C59'
const COLOR_DANGER = '#B54A3F'

function CentrarEnSeleccion({ posicion }: { posicion: PosicionEmpleada | undefined }) {
  const map = useMap()
  useEffect(() => {
    if (posicion) map.flyTo([posicion.latitud, posicion.longitud], Math.max(map.getZoom(), 16))
  }, [map, posicion])
  return null
}

function AjustarVista({ puntos }: { puntos: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (puntos.length === 0) return
    if (puntos.length === 1) map.setView(puntos[0], 16)
    else map.fitBounds(puntos as LatLngBoundsExpression, { padding: [40, 40] })
  }, [map, puntos])
  return null
}

export default function MapaEmpleadas({ posiciones, ubicaciones, seleccionada }: Props) {
  const puntos = useMemo<[number, number][]>(
    () => [
      ...posiciones.map((p) => [p.latitud, p.longitud] as [number, number]),
      ...ubicaciones.map((u) => [u.latitud, u.longitud] as [number, number]),
    ],
    [posiciones, ubicaciones]
  )

  return (
    <MapContainer center={[40.4168, -3.7038]} zoom={6} className="h-full w-full rounded-2xl z-0">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <AjustarVista puntos={puntos} />
      <CentrarEnSeleccion posicion={posiciones.find((p) => p.empleadaId === seleccionada)} />

      {ubicaciones.map((u) => (
        <Circle
          key={u.id}
          center={[u.latitud, u.longitud]}
          radius={u.radio_geofence_metros}
          pathOptions={{ color: COLOR_PRIMARY, weight: 1.5, fillOpacity: 0.08 }}
        >
          <Popup>
            <strong>{u.nombre}</strong>
            <br />
            Radio: {u.radio_geofence_metros} m
          </Popup>
        </Circle>
      ))}

      {posiciones.map((p) => {
        const fuera = p.dentroDelRadio === false
        const activa = seleccionada === p.empleadaId
        return (
          <CircleMarker
            key={p.empleadaId}
            center={[p.latitud, p.longitud]}
            radius={activa ? 12 : 8}
            pathOptions={{
              color: '#fff',
              weight: 2,
              fillColor: fuera ? COLOR_DANGER : COLOR_SUCCESS,
              fillOpacity: 1,
            }}
          >
            <Popup>
              <strong>{p.nombreCompleto}</strong>
              <br />
              {p.tipo === 'entrada' ? 'Entrada' : 'Salida'} a las{' '}
              {new Date(p.hora).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              {p.ubicacionNombre && <><br />{p.ubicacionNombre}</>}
              {p.distanciaMetros != null && <><br />A {Math.round(p.distanciaMetros)} m del portal</>}
              {fuera && <><br /><span style={{ color: COLOR_DANGER }}>Fuera del radio</span></>}
            </Popup>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}
