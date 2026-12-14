import { useMemo, useState, type FormEvent } from 'react'
import { Trash2, Trophy } from 'lucide-react'
import { useProductos } from '../../hooks/useProductos'
import { useProveedores } from '../../hooks/useProveedores'
import { usePrecios } from '../../hooks/usePrecios'
import { useRangosPrecio } from '../../hooks/useRangosPrecio'
import { useConsumoMensual, DIAS_CONSUMO } from '../../hooks/useConsumoMensual'
import { evaluarProducto, rangoDePrecio, formatoEuros, type EvaluacionProducto } from '../../lib/comparativaPrecios'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'
import { TabReposicionPrecios } from './PreciosReposicion'

type Tab = 'comparativa' | 'rangos' | 'reposicion'
type Resultado = { ok: boolean; mensaje: string }

const INPUT = 'w-full border border-black/10 rounded-lg px-3 py-2 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30'
const BOTON = 'bg-primary hover:bg-primary-dark transition-colors text-white font-medium rounded-lg px-4 py-2 text-sm'
const TARJETA = 'bg-white border border-black/5 rounded-2xl shadow-sm p-5'

function Aviso({ r }: { r: Resultado | null }) {
  return r ? <Alert type={r.ok ? 'success' : 'error'}>{r.mensaje}</Alert> : null
}

function TabComparativa() {
  const { productos, cargando: cp } = useProductos(true)
  const { proveedores } = useProveedores()
  const { precios, cargando: cpr } = usePrecios()
  const { rangos } = useRangosPrecio()
  const { items, cuestionarios, cargando: cc } = useConsumoMensual()

  const nombreProveedor = (id: string) => proveedores.find((p) => p.id === id)?.nombre ?? 'Proveedor'

  const evaluaciones = useMemo(() => {
    const consumo = new Map<string, number>()
    for (const it of items) consumo.set(it.producto_id, (consumo.get(it.producto_id) ?? 0) + it.cantidad)
    return productos
      .map((p) => {
        const tramos = precios.filter((x) => x.producto_id === p.id)
        const cons = consumo.get(p.id) ?? 0
        return { producto: p, consumo: cons, evaluacion: evaluarProducto(tramos, cons) as EvaluacionProducto }
      })
      .filter((e) => e.evaluacion.ofertas.length > 0)
  }, [productos, precios, items])

  const grupos = useMemo(() => {
    const mapa = new Map<string, { nombre: string; orden: number; filas: typeof evaluaciones }>()
    for (const e of evaluaciones) {
      const ref = e.evaluacion.mejor?.precio ?? e.evaluacion.ofertas[0].precio
      const rango = rangoDePrecio(ref, rangos)
      const clave = rango?.id ?? 'sin'
      if (!mapa.has(clave)) mapa.set(clave, { nombre: rango ? rango.nombre : 'Sin rango', orden: rango ? rango.precio_min : Infinity, filas: [] })
      mapa.get(clave)!.filas.push(e)
    }
    return [...mapa.values()].sort((a, b) => a.orden - b.orden)
  }, [evaluaciones, rangos])

  const gastoPorEmpleada = useMemo(() => {
    const precioMejor = new Map(evaluaciones.map((e) => [e.producto.id, e.evaluacion.mejor?.precio ?? null]))
    const total = new Map<string, { nombre: string; gasto: number }>()
    for (const it of items) {
      const precio = precioMejor.get(it.producto_id)
      if (precio == null) continue
      const actual = total.get(it.empleada_id) ?? { nombre: it.empleada, gasto: 0 }
      actual.gasto += it.cantidad * precio
      total.set(it.empleada_id, actual)
    }
    return [...total.values()].sort((a, b) => b.gasto - a.gasto)
  }, [evaluaciones, items])

  if (cp || cpr || cc) return <Skeleton className="h-40 w-full" />

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Consumo estimado a partir de {cuestionarios} cuestionario{cuestionarios === 1 ? '' : 's'} de los ultimos {DIAS_CONSUMO} dias. La mejor oferta es el precio unitario mas bajo del tramo que alcanza ese consumo.
      </p>

      {grupos.length === 0 && <p className="text-sm text-muted">Aun no hay precios cargados. Anade proveedores y precios en Reposicion (pestanas Proveedores y Comparativo).</p>}

      {grupos.map((g) => (
        <div key={g.nombre} className="space-y-2">
          <h3 className="font-display font-bold text-ink text-sm">{g.nombre}</h3>
          {g.filas.map(({ producto, consumo, evaluacion }) => (
            <div key={producto.id} className={TARJETA + ' space-y-2'}>
              <div className="flex justify-between gap-3">
                <p className="font-medium text-ink text-sm">{producto.nombre}</p>
                <p className="text-xs text-muted">{evaluacion.sinConsumo ? 'Sin datos de consumo (precio base)' : 'Consumo ~' + consumo.toLocaleString('es-ES') + ' ' + producto.unidad + '/mes'}</p>
              </div>
              {evaluacion.ofertas.map((o) => {
                const esMejor = evaluacion.mejor?.proveedorId === o.proveedorId
                return (
                  <div key={o.proveedorId} className={'flex items-center justify-between gap-3 text-sm rounded-lg px-3 py-2 ' + (esMejor ? 'bg-success-bg text-success font-medium' : 'bg-black/[0.02] text-ink')}>
                    <span className="flex items-center gap-1.5">{esMejor && <Trophy size={13} />} {nombreProveedor(o.proveedorId)}</span>
                    <span className="text-right">
                      {formatoEuros(o.precio)}/{producto.unidad}
                      {o.cantidadMinima > 0 && <span className="text-xs text-muted"> (desde {o.cantidadMinima})</span>}
                      {!o.alcanzaMinimo && <span className="text-xs text-danger"> no alcanza el minimo</span>}
                      {o.costeMensual !== null && o.alcanzaMinimo && <span className="text-xs text-muted"> · {formatoEuros(o.costeMensual)}/mes</span>}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      ))}

      {gastoPorEmpleada.length > 0 && (
        <div className={TARJETA + ' space-y-2'}>
          <h3 className="font-display font-bold text-ink text-sm">Gasto estimado por empleada (ultimos {DIAS_CONSUMO} dias)</h3>
          {gastoPorEmpleada.map((g) => (
            <div key={g.nombre} className="flex justify-between text-sm text-ink">
              <span>{g.nombre}</span>
              <span className="font-medium">{formatoEuros(g.gasto)}</span>
            </div>
          ))}
          <p className="text-xs text-muted">Cantidad usada x precio unitario de la mejor oferta de cada producto.</p>
        </div>
      )}
    </div>
  )
}

function TabRangos() {
  const { rangos, crear, eliminar } = useRangosPrecio()
  const [nombre, setNombre] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const mn = parseFloat(min.replace(',', '.'))
    const mx = max.trim() === '' ? null : parseFloat(max.replace(',', '.'))
    if (!nombre.trim() || isNaN(mn) || mn < 0 || (mx !== null && (isNaN(mx) || mx <= mn))) {
      setResultado({ ok: false, mensaje: 'Indica un nombre y un minimo; si pones maximo, debe ser mayor que el minimo.' })
      return
    }
    const solapa = rangos.some((r) => mn < (r.precio_max ?? Infinity) && (mx ?? Infinity) > r.precio_min)
    if (solapa) {
      setResultado({ ok: false, mensaje: 'Ese rango se solapa con otro existente.' })
      return
    }
    const r = await crear(nombre, mn, mx)
    setResultado(r)
    if (r.ok) { setNombre(''); setMin(''); setMax('') }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className={TARJETA + ' space-y-3'}>
        <h3 className="font-display font-bold text-ink text-sm">Nuevo rango de precio (por unidad)</h3>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej. Economico)" className={INPUT} />
        <div className="grid grid-cols-2 gap-3">
          <input type="number" inputMode="decimal" step="any" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="Desde (EUR)" className={INPUT} />
          <input type="number" inputMode="decimal" step="any" min="0" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Hasta, sin incluir (vacio = sin limite)" className={INPUT} />
        </div>
        <Aviso r={resultado} />
        <button type="submit" className={BOTON}>Crear rango</button>
      </form>
      <div className={TARJETA + ' divide-y divide-black/5 !p-0'}>
        {rangos.length === 0 && <p className="text-sm text-muted p-5">Sin rangos: los productos aparecen en "Sin rango".</p>}
        {rangos.map((r) => (
          <div key={r.id} className="flex items-center justify-between px-5 py-3 text-sm">
            <span className="text-ink">{r.nombre} · {formatoEuros(r.precio_min)} {r.precio_max === null ? 'o mas' : 'a ' + formatoEuros(r.precio_max)}</span>
            <button onClick={() => eliminar(r.id)} className="text-danger hover:bg-danger-bg rounded-lg p-1" aria-label="Eliminar rango"><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}

const TABS: { id: Tab; etiqueta: string }[] = [
  { id: 'comparativa', etiqueta: 'Comparativa' },
  { id: 'rangos', etiqueta: 'Rangos' },
  { id: 'reposicion', etiqueta: 'Reposición' },
]

export function PreciosPage() {
  const [tab, setTab] = useState<Tab>('comparativa')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${tab === t.id ? 'bg-primary text-white' : 'bg-black/5 text-ink'}`}>
            {t.etiqueta}
          </button>
        ))}
      </div>
      {tab === 'comparativa' && <TabComparativa />}
      {tab === 'rangos' && <TabRangos />}
      {tab === 'reposicion' && <TabReposicionPrecios />}
    </div>
  )
}
