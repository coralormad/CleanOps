import { useMemo, useState } from 'react'
import { useTurnosEmparejados } from '../../hooks/useTurnosEmparejados'
import { useReposiciones } from '../../hooks/useReposiciones'
import { useUbicaciones } from '../../hooks/useUbicaciones'
import { useContratos } from '../../hooks/useContratos'
import { useProductos } from '../../hooks/useProductos'
import { usePrecios } from '../../hooks/usePrecios'
import { evaluarProducto, formatoEuros } from '../../lib/comparativaPrecios'
import { calcularFila, diasEnPeriodo } from '../../lib/rentabilidad'
import { descargarExcel } from '../../lib/excelExport'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'

const iso = (d: Date) => d.toISOString().slice(0, 10)

// Rentabilidad por centro: ingreso del contrato - horas fichadas x coste/hora - material (solicitudes aprobadas/entregadas valoradas con el mejor precio).
export function TabRentabilidad() {
  const [desde, setDesde] = useState(() => iso(new Date(Date.now() - 30 * 86400000)))
  const [hasta, setHasta] = useState(() => iso(new Date()))
  const { turnos, cargando: ct } = useTurnosEmparejados({ desde: desde + 'T00:00:00', hasta: hasta + 'T23:59:59' })
  const { reposiciones, cargando: cr } = useReposiciones()
  const { ubicaciones, cargando: cu } = useUbicaciones()
  const { contratos, cargando: cc, guardar } = useContratos()
  const { productos } = useProductos()
  const { precios } = usePrecios()
  const [edit, setEdit] = useState<{ id: string; cliente: string; ingreso: string; coste: string } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  const filas = useMemo(() => {
    const dias = diasEnPeriodo(desde, hasta)
    const horasPorUbi = new Map<string, number>()
    for (const t of turnos) if (t.horas !== null) horasPorUbi.set(t.ubicacionId, (horasPorUbi.get(t.ubicacionId) ?? 0) + t.horas)

    // Precio unitario por producto: mejor oferta segun el consumo total del periodo
    const enPeriodo = reposiciones.filter(
      (r) => r.producto_id && (r.estado === 'aprobada' || r.estado === 'entregada') && r.created_at.slice(0, 10) >= desde && r.created_at.slice(0, 10) <= hasta,
    )
    const consumo = new Map<string, number>()
    for (const r of enPeriodo) consumo.set(r.producto_id!, (consumo.get(r.producto_id!) ?? 0) + r.cantidad)
    const precioUnit = new Map<string, number>()
    for (const [pid, cant] of consumo) {
      const tramos = precios.filter((x) => x.producto_id === pid)
      if (tramos.length === 0) continue
      const ev = evaluarProducto(tramos, cant)
      const oferta = ev.mejor ?? ev.ofertas[0]
      if (oferta) precioUnit.set(pid, oferta.precio)
    }
    const materialPorNombre = new Map<string, number>()
    for (const r of enPeriodo) {
      const nombre = r.ubicaciones_portales?.nombre
      if (!nombre) continue
      materialPorNombre.set(nombre, (materialPorNombre.get(nombre) ?? 0) + r.cantidad * (precioUnit.get(r.producto_id!) ?? 0))
    }

    return ubicaciones
      .map((u) => {
        const c = contratos.find((x) => x.ubicacion_id === u.id)
        return calcularFila({
          ubicacionId: u.id,
          nombre: u.nombre,
          cliente: c?.cliente ?? null,
          ingresoMensual: c?.ingreso_mensual ?? 0,
          costeHora: c?.coste_hora ?? 0,
          horas: horasPorUbi.get(u.id) ?? 0,
          costeMaterial: materialPorNombre.get(u.nombre) ?? 0,
          dias,
        })
      })
      .sort((a, b) => a.margen - b.margen)
  }, [turnos, reposiciones, ubicaciones, contratos, precios, desde, hasta])

  const totales = filas.reduce((a, f) => ({ ingreso: a.ingreso + f.ingreso, coste: a.coste + f.costePersonal + f.costeMaterial, margen: a.margen + f.margen }), { ingreso: 0, coste: 0, margen: 0 })
  const sinContrato = ubicaciones.filter((u) => !contratos.some((c) => c.ubicacion_id === u.id)).length
  const sinPrecios = productos.length > 0 && precios.length === 0

  const abrir = (ubicacionId: string) => {
    const c = contratos.find((x) => x.ubicacion_id === ubicacionId)
    setMsg(null)
    setEdit({ id: ubicacionId, cliente: c?.cliente ?? '', ingreso: String(c?.ingreso_mensual ?? ''), coste: String(c?.coste_hora ?? '') })
  }

  const enviar = async () => {
    if (!edit) return
    const r = await guardar({ ubicacion_id: edit.id, cliente: edit.cliente, ingreso_mensual: Number(edit.ingreso) || 0, coste_hora: Number(edit.coste) || 0 })
    setMsg({ ok: r.ok, texto: r.mensaje })
    if (r.ok) setEdit(null)
  }

  const exportar = () =>
    descargarExcel('rentabilidad.xlsx', [
      { nombre: 'Por centro', filas: filas.map((f) => ({ Centro: f.nombre, Cliente: f.cliente ?? '', Ingreso: Math.round(f.ingreso * 100) / 100, Horas: Math.round(f.horas * 100) / 100, 'Coste personal': Math.round(f.costePersonal * 100) / 100, 'Coste material': Math.round(f.costeMaterial * 100) / 100, Margen: Math.round(f.margen * 100) / 100, 'Margen %': f.margenPct === null ? '' : Math.round(f.margenPct * 10) / 10 })) },
    ])

  if (ct || cr || cu || cc) return <div className="bg-white border border-black/5 rounded-2xl p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-full" />)}</div>

  const editando = edit ? ubicaciones.find((u) => u.id === edit.id) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted">Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="block border border-black/10 rounded-lg px-2 py-1.5 text-sm text-ink" /></label>
        <label className="text-xs text-muted">Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="block border border-black/10 rounded-lg px-2 py-1.5 text-sm text-ink" /></label>
        <button onClick={exportar} className="ml-auto text-sm px-3 py-1.5 rounded-lg border border-black/10 text-ink">Exportar Excel</button>
      </div>

      {sinContrato > 0 && <Alert type="info">{sinContrato} centro(s) sin contrato: introduce ingreso mensual y coste/hora con «Editar» para ver su margen.</Alert>}
      {sinPrecios && <Alert type="info">No hay precios de proveedor cargados: el coste de material aparecerá a 0 €.</Alert>}
      {msg && <Alert type={msg.ok ? 'success' : 'error'}>{msg.texto}</Alert>}

      <div className="grid grid-cols-3 gap-3">
        {[['Ingresos', totales.ingreso], ['Costes', totales.coste], ['Margen', totales.margen]].map(([l, v]) => (
          <div key={l as string} className="bg-white border border-black/5 rounded-2xl p-4">
            <p className="text-xs text-muted">{l as string}</p>
            <p className={`font-display font-bold text-lg ${l === 'Margen' && (v as number) < 0 ? 'text-red-600' : 'text-ink'}`}>{formatoEuros(v as number)}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-black/5">
              <th className="p-3">Centro</th><th className="p-3">Ingreso</th><th className="p-3">Horas</th><th className="p-3">Personal</th><th className="p-3">Material</th><th className="p-3">Margen</th><th className="p-3">%</th><th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.ubicacionId} className="border-b border-black/5 last:border-0">
                <td className="p-3 font-medium text-ink">{f.nombre}{f.cliente && <span className="block text-xs text-muted">{f.cliente}</span>}</td>
                <td className="p-3">{formatoEuros(f.ingreso)}</td>
                <td className="p-3">{f.horas.toFixed(1)}</td>
                <td className="p-3">{formatoEuros(f.costePersonal)}</td>
                <td className="p-3">{formatoEuros(f.costeMaterial)}</td>
                <td className={`p-3 font-semibold ${f.margen < 0 ? 'text-red-600' : 'text-ink'}`}>{formatoEuros(f.margen)}</td>
                <td className={`p-3 ${f.margenPct !== null && f.margenPct < 0 ? 'text-red-600' : ''}`}>{f.margenPct === null ? '—' : f.margenPct.toFixed(1) + ' %'}</td>
                <td className="p-3"><button onClick={() => abrir(f.ubicacionId)} className="text-primary text-xs font-medium">Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && editando && (
        <div className="bg-white border border-black/5 rounded-2xl p-4 space-y-3 max-w-md">
          <h3 className="font-display font-bold text-ink text-sm">Contrato · {editando.nombre}</h3>
          <input placeholder="Cliente" value={edit.cliente} onChange={(e) => setEdit({ ...edit, cliente: e.target.value })} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <input type="number" min="0" step="0.01" placeholder="Ingreso mensual (€)" value={edit.ingreso} onChange={(e) => setEdit({ ...edit, ingreso: e.target.value })} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <input type="number" min="0" step="0.01" placeholder="Coste por hora de personal (€)" value={edit.coste} onChange={(e) => setEdit({ ...edit, coste: e.target.value })} className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <div className="flex gap-2">
            <button onClick={enviar} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium">Guardar</button>
            <button onClick={() => setEdit(null)} className="px-4 py-2 rounded-lg border border-black/10 text-sm">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}
