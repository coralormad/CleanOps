import { useState } from 'react'
import { useIncidenciasAsistencia } from '../../hooks/useIncidenciasAsistencia'
import { ETIQUETA_INCIDENCIA, GRACIA_ENTRADA_MIN, TOLERANCIA_SALIDA_MIN } from '../../lib/incidenciasAsistencia'
import { descargarExcel } from '../../lib/excelExport'
import { Skeleton } from '../../components/Skeleton'

const iso = (d: Date) => d.toISOString().slice(0, 10)

// Turnos planificados sin fichaje, con entrada tardía o con salida anticipada en el periodo.
export function TabIncidencias() {
  const [desde, setDesde] = useState(() => iso(new Date(Date.now() - 30 * 86400000)))
  const [hasta, setHasta] = useState(() => iso(new Date()))
  const { incidencias, cargando } = useIncidenciasAsistencia(desde, hasta)

  const contar = (tipo: string) => incidencias.filter((i) => i.tipo === tipo).length

  const exportar = () =>
    descargarExcel('incidencias-asistencia.xlsx', [
      {
        nombre: 'Incidencias',
        filas: incidencias.map((i) => ({
          Fecha: i.fecha,
          Empleada: i.empleadaNombre,
          Edificio: i.ubicacionNombre,
          Turno: i.horario,
          Incidencia: ETIQUETA_INCIDENCIA[i.tipo],
          Minutos: i.minutos,
        })),
      },
    ])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="block border border-black/10 rounded-lg px-2 py-1.5 text-sm text-ink" /></label>
        <label className="text-xs text-muted">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="block border border-black/10 rounded-lg px-2 py-1.5 text-sm text-ink" /></label>
        <button onClick={exportar} disabled={incidencias.length === 0} className="ml-auto text-sm px-3 py-1.5 rounded-lg border border-black/10 text-ink disabled:opacity-40">Exportar Excel</button>
      </div>

      <p className="text-xs text-muted">Margen de entrada {GRACIA_ENTRADA_MIN} min · margen de salida {TOLERANCIA_SALIDA_MIN} min. Una entrada cuenta para el turno si llega hasta 1 h antes del inicio.</p>

      {cargando ? (
        <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {(['sin_entrada', 'retraso', 'salida_anticipada'] as const).map((t) => (
              <div key={t} className="bg-white border border-black/5 rounded-2xl p-4">
                <p className="text-xs text-muted">{ETIQUETA_INCIDENCIA[t]}</p>
                <p className="font-display font-bold text-lg text-ink">{contar(t)}</p>
              </div>
            ))}
          </div>

          {incidencias.length === 0 ? (
            <p className="text-sm text-muted bg-white border border-black/5 rounded-2xl shadow-sm p-5">Sin incidencias en este periodo.</p>
          ) : (
            <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted border-b border-black/5">
                    <th className="p-3">Fecha</th><th className="p-3">Empleada</th><th className="p-3">Edificio</th><th className="p-3">Turno</th><th className="p-3">Incidencia</th><th className="p-3">Minutos</th>
                  </tr>
                </thead>
                <tbody>
                  {incidencias.map((i) => (
                    <tr key={i.clave} className="border-b border-black/5 last:border-0">
                      <td className="p-3 whitespace-nowrap">{i.fecha}</td>
                      <td className="p-3 font-medium text-ink">{i.empleadaNombre}</td>
                      <td className="p-3">{i.ubicacionNombre}</td>
                      <td className="p-3 whitespace-nowrap">{i.horario}</td>
                      <td className="p-3">{ETIQUETA_INCIDENCIA[i.tipo]}</td>
                      <td className="p-3">{i.tipo === 'sin_entrada' ? '—' : i.minutos}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
