import { useMemo, useState } from 'react'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { usePortalCliente } from '../../hooks/usePortalCliente'
import { diasDelMes, horasEnPeriodo, horasSemanales, type TurnoContrato } from '../../lib/horasContrato'
import { bajoUmbral, UMBRAL_CALIDAD } from '../../lib/calidad'
import { formatearFechaHora, badgeEstadoReposicion } from '../../lib/formato'
import { Skeleton } from '../../components/Skeleton'

// Portal de solo lectura para clientes: horas contratadas, calidad y reposicion de sus edificios.
export function ClientePage() {
  const { perfil, cerrarSesion } = useAuth()
  const { turnos, inspecciones, fotos, solicitudes, cargando } = usePortalCliente()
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
          empleadas: [...porEmpleada.values()]
            .map((emp) => ({ nombre: emp.nombre, horasSemana: horasSemanales(emp.turnos), horasMes: horasEnPeriodo(emp.turnos, dias) }))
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
      return { id: e.id, nombre: e.nombre, ultima, fotosUltima, historial: mias.slice(0, 8) }
    })
  }, [edificios, inspecciones, fotos])

  if (cargando) {
    return <div className="p-6 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-white border-b border-black/5 px-6 py-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted">Portal de cliente</p>
          <h1 className="font-display font-bold text-ink">{perfil?.nombreCompleto}</h1>
        </div>
        <button onClick={cerrarSesion} className="flex items-center gap-2 text-sm text-muted hover:text-ink"><LogOut size={16} /> Salir</button>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-8">
        <section className="space-y-3">
          <h2 className="font-display font-bold text-ink">Horas contratadas · mes actual</h2>
          <p className="text-xs text-muted">Calculadas a partir de los turnos planificados de cada edificio.</p>
          {edificios.length === 0 && <p className="text-sm text-muted">No hay edificios asociados a tu contrato.</p>}
          {edificios.map((e) => (
            <div key={e.id} className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
              <div className="flex justify-between items-center p-4 border-b border-black/5">
                <p className="font-medium text-ink">{e.nombre}</p>
                <p className="font-display font-bold text-ink">{e.horasMes.toFixed(1)} h</p>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted"><th className="p-3">Empleada</th><th className="p-3">Horas / semana</th><th className="p-3">Horas en el mes</th></tr>
                </thead>
                <tbody>
                  {e.empleadas.map((emp) => (
                    <tr key={emp.nombre} className="border-t border-black/5">
                      <td className="p-3">{emp.nombre}</td>
                      <td className="p-3">{emp.horasSemana.toFixed(1)}</td>
                      <td className="p-3">{emp.horasMes.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="font-display font-bold text-ink">Calidad · última inspección semanal</h2>
          <p className="text-xs text-muted">Cumplimiento mínimo: {UMBRAL_CALIDAD} %.</p>
          {calidad.map((c) => (
            <div key={c.id} className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3">
              <div className="flex justify-between items-center">
                <p className="font-medium text-ink">{c.nombre}</p>
                {c.ultima ? (
                  <p className={`font-display font-bold ${bajoUmbral(c.ultima.puntuacion) ? 'text-red-600' : 'text-ink'}`}>
                    {c.ultima.puntuacion} % <span className="text-xs text-muted font-normal">semana {c.ultima.semana}</span>
                  </p>
                ) : (
                  <p className="text-sm text-warning">Sin inspecciones</p>
                )}
              </div>
              {c.historial.length > 1 && <p className="text-xs text-muted">Últimas semanas: {c.historial.map((h) => `${h.puntuacion} %`).join(' · ')}</p>}
              {c.fotosUltima.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {c.fotosUltima.map((f, idx) => (
                    <a key={idx} href={f.foto_url} target="_blank" rel="noreferrer" className="block">
                      <img src={f.foto_url} alt={f.descripcion} className="w-full h-24 object-cover rounded-lg border border-black/5" />
                      <span className="text-xs text-muted">{f.descripcion}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="font-display font-bold text-ink">Reposición · últimas solicitudes</h2>
          <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted border-b border-black/5"><th className="p-3">Fecha</th><th className="p-3">Edificio</th><th className="p-3">Producto</th><th className="p-3">Cantidad</th><th className="p-3">Estado</th></tr>
              </thead>
              <tbody>
                {solicitudes.length === 0 && <tr><td colSpan={5} className="p-3 text-muted">Sin solicitudes.</td></tr>}
                {solicitudes.map((s) => (
                  <tr key={s.id} className="border-t border-black/5">
                    <td className="p-3 whitespace-nowrap">{formatearFechaHora(s.created_at)}</td>
                    <td className="p-3">{s.ubicaciones_portales?.nombre ?? '—'}</td>
                    <td className="p-3">{s.productos?.nombre ?? '—'}</td>
                    <td className="p-3">{s.cantidad} {s.productos?.unidad ?? ''}</td>
                    <td className="p-3"><span className={badgeEstadoReposicion(s.estado)}>{s.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}
