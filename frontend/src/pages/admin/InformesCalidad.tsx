import { useMemo, useState } from 'react'
import { useUbicaciones } from '../../hooks/useUbicaciones'
import { useCalidad } from '../../hooks/useCalidad'
import { bajoUmbral, lunesDeLaSemana, UMBRAL_CALIDAD } from '../../lib/calidad'
import { descargarExcel } from '../../lib/excelExport'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'

const SEMANAS = 8

// Cumplimiento semanal de la checklist por edificio, con la gestion de sus ítems propios.
export function TabCalidad() {
  const [semanaActual] = useState(() => lunesDeLaSemana())
  const [desde] = useState(() => lunesDeLaSemana(new Date(Date.now() - (SEMANAS - 1) * 7 * 86400000)))
  const { ubicaciones, cargando: cu } = useUbicaciones()
  const { inspecciones, items, cargando, crearItem, alternarItem } = useCalidad(desde)
  const [edificioItems, setEdificioItems] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [conFoto, setConFoto] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  const filas = useMemo(() => {
    return ubicaciones
      .map((u) => {
        const mias = inspecciones.filter((i) => i.ubicacion_id === u.id)
        const actual = mias.find((i) => i.semana === semanaActual)
        const ultima = mias[0]
        return {
          id: u.id,
          nombre: u.nombre,
          actual: actual?.puntuacion ?? null,
          ultima: ultima?.puntuacion ?? null,
          semanasBajo: mias.filter((i) => bajoUmbral(i.puntuacion)).length,
          inspeccionadas: mias.length,
        }
      })
      .sort((a, b) => (a.actual === null ? 0 : 1) - (b.actual === null ? 0 : 1) || a.nombre.localeCompare(b.nombre))
  }, [ubicaciones, inspecciones, semanaActual])

  const pendientes = filas.filter((f) => f.actual === null).length
  const edificio = edificioItems ?? ubicaciones[0]?.id ?? null
  const itemsEdificio = items.filter((i) => i.ubicacion_id === edificio)

  const exportar = () =>
    descargarExcel('calidad-semanal.xlsx', [
      {
        nombre: 'Inspecciones',
        filas: inspecciones.map((i) => ({
          Semana: i.semana,
          Edificio: i.ubicaciones_portales?.nombre ?? '',
          Empleada: i.empleadas?.nombre_completo ?? '',
          'Cumplimiento %': i.puntuacion,
          Estado: bajoUmbral(i.puntuacion) ? 'Bajo umbral' : 'Correcto',
        })),
      },
    ])

  const añadir = async () => {
    if (!edificio) return
    const r = await crearItem(edificio, texto, conFoto)
    setMsg({ ok: r.ok, texto: r.mensaje })
    if (r.ok) {
      setTexto('')
      setConFoto(false)
    }
  }

  if (cu || cargando) return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted">Últimas {SEMANAS} semanas · umbral {UMBRAL_CALIDAD} % · semana actual desde {semanaActual}</p>
        <button onClick={exportar} disabled={inspecciones.length === 0} className="ml-auto text-sm px-3 py-1.5 rounded-lg border border-black/10 text-ink disabled:opacity-40">Exportar Excel</button>
      </div>

      {pendientes > 0 && <Alert type="warning">{pendientes} edificio(s) sin inspección esta semana.</Alert>}

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-black/5">
              <th className="p-3">Edificio</th><th className="p-3">Esta semana</th><th className="p-3">Última</th><th className="p-3">Semanas bajo umbral</th><th className="p-3">Inspecciones</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id} className="border-b border-black/5 last:border-0">
                <td className="p-3 font-medium text-ink">{f.nombre}</td>
                <td className={`p-3 ${f.actual === null ? 'text-warning' : bajoUmbral(f.actual) ? 'text-red-600 font-semibold' : 'text-ink'}`}>{f.actual === null ? 'Pendiente' : f.actual + ' %'}</td>
                <td className="p-3">{f.ultima === null ? '—' : f.ultima + ' %'}</td>
                <td className="p-3">{f.semanasBajo}</td>
                <td className="p-3">{f.inspeccionadas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-4 space-y-3 max-w-xl">
        <h3 className="font-display font-bold text-ink text-sm">Checklist propia por edificio</h3>
        <p className="text-xs text-muted">Además de un ítem de stock por cada producto asignado, puedes añadir controles específicos del edificio.</p>
        <select value={edificio ?? ''} onChange={(e) => setEdificioItems(e.target.value)} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm">
          {ubicaciones.map((u) => (
            <option key={u.id} value={u.id}>{u.nombre}</option>
          ))}
        </select>

        <ul className="space-y-2">
          {itemsEdificio.length === 0 && <li className="text-xs text-muted">Sin ítems propios.</li>}
          {itemsEdificio.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 text-sm">
              <span className={i.activo ? 'text-ink' : 'text-muted line-through'}>{i.texto}{i.requiere_foto && <span className="text-xs text-muted"> · con foto</span>}</span>
              <button onClick={async () => {
                const r = await alternarItem(i.id, i.activo)
                setMsg({ ok: r.ok, texto: r.mensaje })
              }} className="text-xs text-primary font-medium">{i.activo ? 'Desactivar' : 'Activar'}</button>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nuevo control (p. ej. vaciar papeleras)" className="flex-1 min-w-[12rem] border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <label className="text-xs text-muted flex items-center gap-1"><input type="checkbox" checked={conFoto} onChange={(e) => setConFoto(e.target.checked)} /> Foto</label>
          <button onClick={añadir} disabled={!texto.trim()} className="px-3 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40">Añadir</button>
        </div>
        {msg && <Alert type={msg.ok ? 'success' : 'error'}>{msg.texto}</Alert>}
      </div>
    </div>
  )
}
