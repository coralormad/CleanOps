import { useMemo, useState } from 'react'
import { ClipboardCheck, Clock, LogOut, PackagePlus } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { usePortalCliente } from '../../hooks/usePortalCliente'
import { diasDelMes, horasEnPeriodo, horasSemanales, type TurnoContrato } from '../../lib/horasContrato'
import { bajoUmbral, UMBRAL_CALIDAD } from '../../lib/calidad'
import { formatearFechaHora } from '../../lib/formato'
import { Alert } from '../../components/Alert'
import { FondoAurora } from '../../components/FondoAurora'
import { Indicador } from '../../components/Indicador'
import { InsigniaEstado } from '../../components/InsigniaEstado'
import { Skeleton } from '../../components/Skeleton'

const horas = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 })
const fechaCorta = (dia: string) => new Date(dia + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

// Portal de solo lectura para clientes: horas contratadas, calidad y reposicion de sus edificios.
export function ClientePage() {
  const { perfil, cerrarSesion } = useAuth()
  const { turnos, inspecciones, fotos, solicitudes, cargando, error } = usePortalCliente()
  const [hoy] = useState(() => new Date())
  const dias = diasDelMes(hoy.getFullYear(), hoy.getMonth())

  const edificios = useMemo(() => {
    const mapa = new Map<string, { nombre: string; turnos: TurnoContrato[] }>()
    for (const t of turnos) {
      const e = mapa.get(t.ubicacionId) ?? { nombre: t.ubicacionNombre, turnos: [] }
      e.turnos.push(t)
      mapa.set(t.ubicacionId, e)
    }
    return [...mapa]
      .map(([id, e]) => {
        const porEmpleada = new Map<string, { nombre: string; turnos: TurnoContrato[] }>()
        for (const t of e.turnos) {
          const emp = porEmpleada.get(t.empleadaId) ?? { nombre: t.empleadaNombre, turnos: [] }
          emp.turnos.push(t)
          porEmpleada.set(t.empleadaId, emp)
        }
        return {
          id,
          nombre: e.nombre,
          horasMes: horasEnPeriodo(e.turnos, dias),
          empleadas: [...porEmpleada]
            .map(([empId, emp]) => ({ id: empId, nombre: emp.nombre, horasSemana: horasSemanales(emp.turnos), horasMes: horasEnPeriodo(emp.turnos, dias) }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre)),
        }
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
  }, [turnos, dias])

  const calidad = useMemo(() => {
    return edificios.map((e) => {
      const mias = inspecciones.filter((i) => i.ubicacion_id === e.id)
      const ultima = mias[0] ?? null
      const fotosUltima = ultima ? fotos.filter((f) => f.inspeccion_id === ultima.id) : []
      return { edificio: e, ultima, fotosUltima, historial: mias.slice(0, 8) }
    })
  }, [edificios, inspecciones, fotos])

  const horasMes = edificios.reduce((t, e) => t + e.horasMes, 0)
  const conInspeccion = calidad.filter((c) => c.ultima)
  const calidadMedia = conInspeccion.length > 0 ? Math.round(conInspeccion.reduce((t, c) => t + (c.ultima?.puntuacion ?? 0), 0) / conInspeccion.length) : null
  const enCurso = solicitudes.filter((s) => s.estado === 'pendiente' || s.estado === 'aprobada').length
  const nombreMes = hoy.toLocaleDateString('es-ES', { month: 'long' })

  return (
    <div className="min-h-dvh">
      <FondoAurora />
      <header className="sticky top-0 z-20 border-b border-black/5 bg-[#f7fafc]/90 backdrop-blur-lg pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted">Portal de cliente</p>
            <h1 className="font-display font-bold text-ink truncate">{perfil?.nombreCompleto}</h1>
          </div>
          <button onClick={cerrarSesion} className="shrink-0 flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink hover:bg-black/5"><LogOut size={16} aria-hidden="true" /> Salir</button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-8">
        {error && <Alert type="error">No se pudieron cargar todos los datos. Revisa la conexión y recarga la página.</Alert>}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="col-span-2 sm:col-span-1">
            <Indicador etiqueta={`Horas contratadas en ${nombreMes}`} icono={Clock} cargando={cargando} valor={error ? '–' : `${horas(horasMes)} h`} detalle={error ? 'Sin datos' : `${edificios.length} ${edificios.length === 1 ? 'edificio' : 'edificios'}`} />
          </div>
          <Indicador etiqueta="Calidad media" icono={ClipboardCheck} cargando={cargando} valor={error || calidadMedia === null ? '–' : `${calidadMedia} %`} atencion={calidadMedia !== null && bajoUmbral(calidadMedia)} detalle={`Mínimo ${UMBRAL_CALIDAD} %`} />
          <Indicador etiqueta="Pedidos en curso" icono={PackagePlus} cargando={cargando} valor={error ? '–' : enCurso} detalle="De reposición" />
        </div>

        <section className="space-y-3">
          <div>
            <h2 className="font-display font-bold text-lg text-ink">Tus edificios</h2>
            <p className="text-sm text-muted">Horas según los turnos planificados y resultado de la última inspección semanal.</p>
          </div>
          {cargando && [1, 2].map((i) => <Skeleton key={i} className="h-40 w-full rounded-2xl" />)}
          {!cargando && !error && edificios.length === 0 && <p className="glass rounded-2xl p-5 text-sm text-muted">Todavía no hay edificios asociados a tu contrato.</p>}
          {calidad.map(({ edificio: e, ultima, fotosUltima, historial }) => (
            <article key={e.id} className="glass rounded-2xl overflow-hidden">
              <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-ink">{e.nombre}</h3>
                  <p className="text-sm text-muted tabular-nums">{horas(e.horasMes)} h en {nombreMes}</p>
                </div>
                {ultima ? (
                  <div className="text-right shrink-0">
                    <p className={`font-display font-extrabold text-2xl leading-7 tabular-nums ${bajoUmbral(ultima.puntuacion) ? 'text-danger' : 'text-success'}`}>{ultima.puntuacion} %</p>
                    <p className="text-xs text-muted">{bajoUmbral(ultima.puntuacion) ? 'Bajo el mínimo · ' : ''}semana del {fechaCorta(ultima.semana)}</p>
                  </div>
                ) : (
                  <p className="shrink-0 text-sm text-muted">Sin inspecciones</p>
                )}
              </div>

              <table className="w-full text-sm border-t border-black/5">
                <thead>
                  <tr className="text-xs text-muted bg-black/[0.02]">
                    <th scope="col" className="text-left font-medium px-4 sm:px-5 py-2">Empleada</th>
                    <th scope="col" className="text-right font-medium px-2 py-2">Por semana</th>
                    <th scope="col" className="text-right font-medium px-4 sm:px-5 py-2">Este mes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {e.empleadas.map((emp) => (
                    <tr key={emp.id}>
                      <td className="px-4 sm:px-5 py-2.5 text-ink">{emp.nombre}</td>
                      <td className="px-2 py-2.5 text-right text-muted whitespace-nowrap">{horas(emp.horasSemana)} h</td>
                      <td className="px-4 sm:px-5 py-2.5 text-right text-ink whitespace-nowrap">{horas(emp.horasMes)} h</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {(historial.length > 1 || fotosUltima.length > 0) && (
                <div className="border-t border-black/5 p-4 sm:p-5 space-y-4">
                  {historial.length > 1 && (
                    <div>
                      <p className="text-xs text-muted mb-2">Calidad de las últimas semanas</p>
                      <ol className="flex flex-wrap gap-2">
                        {[...historial].reverse().map((h) => (
                          <li key={h.id} className={`rounded-lg px-2.5 py-1.5 text-center tabular-nums ${bajoUmbral(h.puntuacion) ? 'bg-danger-bg text-danger' : 'bg-success-bg text-success'}`}>
                            <span className="block text-sm font-semibold">{h.puntuacion} %</span>
                            <span className="block text-xs">{fechaCorta(h.semana)}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {fotosUltima.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {fotosUltima.map((f, idx) => (
                        <a key={idx} href={f.foto_url} target="_blank" rel="noreferrer" className="pulsable block">
                          <img src={f.foto_url} alt={f.descripcion} loading="lazy" className="w-full aspect-[4/3] object-cover rounded-lg bg-black/5" />
                          <span className="block text-xs text-muted mt-1">{f.descripcion}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="font-display font-bold text-lg text-ink">Pedidos de reposición</h2>
          <div className="glass rounded-2xl divide-y divide-black/5">
            {cargando && <div className="p-5"><Skeleton className="h-10 w-full" /></div>}
            {!cargando && solicitudes.length === 0 && <p className="p-5 text-sm text-muted">{error ? 'Sin datos.' : 'No hay pedidos todavía.'}</p>}
            {solicitudes.map((s) => (
              <div key={s.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{s.cantidad} {s.productos?.unidad ?? 'ud.'} · {s.productos?.nombre ?? 'Producto'}</p>
                  <p className="text-xs text-muted">{s.ubicaciones_portales?.nombre ?? 'Edificio'} · {formatearFechaHora(s.created_at)}</p>
                </div>
                <InsigniaEstado estado={s.estado} />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
