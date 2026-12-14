import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Globe, Plus, Store } from 'lucide-react'
import { useProductos } from '../../hooks/useProductos'
import { useProveedores, type TipoProveedor } from '../../hooks/useProveedores'
import { usePrecios } from '../../hooks/usePrecios'
import { useUbicaciones } from '../../hooks/useUbicaciones'
import { Alert } from '../../components/Alert'
import { Skeleton } from '../../components/Skeleton'
import { DireccionBuscador } from '../../components/DireccionBuscador'
import { calcularRuta, optimizarCompra, type Punto, type RutaCalculada } from '../../lib/rutaCompra'

const MapaRuta = lazy(() => import('../../components/MapaRuta'))

const CAMPO = 'w-full border border-black/10 rounded-lg px-3 py-2 text-sm transition-shadow focus:outline-none focus:ring-2 focus:ring-primary/30'
const euros = (n: number) => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })

export function TabComparativo() {
  const { productos, cargando: cargandoProductos } = useProductos(true)
  const { proveedores, cargando: cargandoProveedores } = useProveedores()
  const { precios, cargando: cargandoPrecios, guardar } = usePrecios()
  const activos = proveedores.filter((p) => p.activo)

  const [productoId, setProductoId] = useState('')
  const [proveedorId, setProveedorId] = useState('')
  const [precio, setPrecio] = useState('')
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  const precioDe = (prod: string, prov: string) => precios.find((p) => p.producto_id === prod && p.proveedor_id === prov)?.precio

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const res = await guardar(productoId, proveedorId, Number(precio.replace(',', '.')))
    setMensaje({ ok: res.ok, texto: res.mensaje })
    if (res.ok) setPrecio('')
  }

  if (cargandoProductos || cargandoProveedores || cargandoPrecios) {
    return <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-black/5 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-black/5 bg-black/[0.02]">
              <th className="text-left font-medium text-muted px-4 py-3">Producto</th>
              {activos.map((p) => <th key={p.id} className="text-right font-medium text-muted px-4 py-3 whitespace-nowrap">{p.nombre}</th>)}
              <th className="text-right font-medium text-muted px-4 py-3 whitespace-nowrap">Ahorro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {productos.map((prod) => {
              const valores = activos.map((p) => precioDe(prod.id, p.id)).filter((v): v is number => v != null)
              const min = valores.length ? Math.min(...valores) : null
              const max = valores.length ? Math.max(...valores) : null
              return (
                <tr key={prod.id}>
                  <td className="px-4 py-3 font-medium text-ink">{prod.nombre} <span className="text-xs text-muted font-normal">({prod.unidad})</span></td>
                  {activos.map((p) => {
                    const v = precioDe(prod.id, p.id)
                    const barato = v != null && v === min && valores.length > 1
                    return (
                      <td key={p.id} className={`px-4 py-3 text-right whitespace-nowrap ${barato ? 'text-success font-semibold bg-success-bg' : 'text-ink'}`}>
                        {v != null ? euros(v) : <span className="text-muted">-</span>}
                      </td>
                    )
                  })}
                  <td className="px-4 py-3 text-right text-muted whitespace-nowrap">
                    {min != null && max != null && max > min ? euros(max - min) + ' (' + Math.round(((max - min) / max) * 100) + '%)' : '-'}
                  </td>
                </tr>
              )
            })}
            {productos.length === 0 && <tr><td className="px-4 py-5 text-muted" colSpan={activos.length + 2}>Aún no hay productos.</td></tr>}
          </tbody>
        </table>
      </div>

      <form onSubmit={enviar} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
        <h3 className="font-display font-bold text-ink text-sm">Registrar o actualizar precio</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <select value={productoId} onChange={(e) => setProductoId(e.target.value)} className={CAMPO} required>
            <option value="">Producto...</option>
            {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <select value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} className={CAMPO} required>
            <option value="">Proveedor...</option>
            {activos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <input type="text" inputMode="decimal" placeholder="Precio (€)" value={precio} onChange={(e) => setPrecio(e.target.value)} className={CAMPO} required />
        </div>
        {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}
        <button type="submit" className="bg-primary text-white rounded-lg px-4 py-2 text-sm font-medium">Guardar precio</button>
      </form>
    </div>
  )
}

export function TabProveedores() {
  const { proveedores, cargando, guardando, crear, alternarActivo } = useProveedores()
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState<TipoProveedor>('tienda')
  const [web, setWeb] = useState('')
  const [direccion, setDireccion] = useState({ texto: '', lat: 0, lon: 0 })
  const [claveBuscador, setClaveBuscador] = useState(0)
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const conDireccion = direccion.texto !== ''
    if (tipo !== 'online' && !conDireccion) {
      setMensaje({ ok: false, texto: 'Selecciona una dirección para poder situarlo en el mapa.' })
      return
    }
    const res = await crear({
      nombre, tipo, web,
      direccion: direccion.texto,
      latitud: conDireccion ? direccion.lat : null,
      longitud: conDireccion ? direccion.lon : null,
    })
    setMensaje({ ok: res.ok, texto: res.mensaje })
    if (res.ok) {
      setNombre(''); setWeb(''); setDireccion({ texto: '', lat: 0, lon: 0 }); setClaveBuscador((k) => k + 1)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={enviar} className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
        <h3 className="font-display font-bold text-ink text-sm">Nuevo proveedor</h3>
        <input type="text" placeholder="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} required />
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoProveedor)} className={CAMPO}>
          <option value="tienda">Tienda</option>
          <option value="mayorista">Mayorista</option>
          <option value="online">Online (sin dirección)</option>
        </select>
        {tipo !== 'online' && (
          <DireccionBuscador
            key={claveBuscador}
            etiqueta="Dirección del proveedor"
            onSeleccionar={(texto, lat, lon) => setDireccion({ texto, lat, lon })}
          />
        )}
        <input type="url" placeholder="Web (opcional)" value={web} onChange={(e) => setWeb(e.target.value)} className={CAMPO} />
        {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}
        <button type="submit" disabled={guardando} className="bg-primary text-white rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50 flex items-center gap-2">
          <Plus size={15} /> {guardando ? 'Guardando...' : 'Añadir proveedor'}
        </button>
      </form>

      <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
        {cargando && <div className="p-5 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-6 w-full" />)}</div>}
        {!cargando && proveedores.length === 0 && <p className="text-sm text-muted p-5">Aún no hay proveedores.</p>}
        {!cargando && proveedores.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className={`text-sm font-medium truncate flex items-center gap-1.5 ${p.activo ? 'text-ink' : 'text-muted line-through'}`}>
                {p.tipo === 'online' ? <Globe size={13} /> : <Store size={13} />} {p.nombre}
              </p>
              <p className="text-xs text-muted truncate capitalize">{p.tipo}{p.direccion ? ' · ' + p.direccion : ''}</p>
            </div>
            <button onClick={() => alternarActivo(p.id, !p.activo)} className={`text-xs px-3 py-1.5 rounded-full font-medium shrink-0 ${p.activo ? 'bg-success-bg text-success' : 'bg-black/5 text-muted'}`}>
              {p.activo ? 'Activo' : 'Inactivo'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function TabRuta() {
  const { productos } = useProductos(true)
  const { proveedores } = useProveedores()
  const { precios } = usePrecios()
  const { ubicaciones } = useUbicaciones()

  const [origenId, setOrigenId] = useState('')
  const [elegidos, setElegidos] = useState<string[]>([])
  const [costeKm, setCosteKm] = useState('0.30')
  const [ruta, setRuta] = useState<RutaCalculada | null>(null)

  const origen: Punto | null = useMemo(() => {
    const u = ubicaciones.find((x) => x.id === origenId)
    return u ? { id: u.id, nombre: u.nombre, latitud: u.latitud, longitud: u.longitud } : null
  }, [ubicaciones, origenId])

  const costePorKm = Math.max(0, Number(costeKm.replace(',', '.')) || 0)

  const resultado = useMemo(() => {
    if (!origen || elegidos.length === 0) return null
    return optimizarCompra(
      origen,
      elegidos,
      precios.map((p) => ({ productoId: p.producto_id, proveedorId: p.proveedor_id, precio: p.precio })),
      proveedores.filter((p) => p.activo),
      costePorKm,
    )
  }, [origen, elegidos, precios, proveedores, costePorKm])

  const plan = resultado?.optimo ?? null
  const base = resultado?.masBarato ?? null
  const paradas = useMemo(() => plan?.paradas ?? [], [plan])
  const ahorroNeto = plan && base ? base.costeTotal - plan.costeTotal : 0

  useEffect(() => {
    if (!origen || paradas.length === 0) return
    let vigente = true
    calcularRuta([origen, ...paradas]).then((r) => { if (vigente) setRuta(r) })
    return () => { vigente = false }
  }, [origen, paradas])

  const trazado = origen && paradas.length > 0 && ruta ? ruta.trazado : []
  const idsParadas = new Set(paradas.map((p) => p.id))
  const otros: Punto[] = proveedores
    .filter((p) => p.activo && p.latitud != null && p.longitud != null && !idsParadas.has(p.id))
    .map((p) => ({ id: p.id, nombre: p.nombre, latitud: p.latitud as number, longitud: p.longitud as number }))

  const alternar = (id: string) => setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const nombreProveedor = (id: string) => proveedores.find((p) => p.id === id)
  const nombreProducto = (id: string) => productos.find((p) => p.id === id)?.nombre ?? ''
  const km = (m: number) => (m / 1000).toFixed(1) + ' km'

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="space-y-3 order-2 lg:order-1">
        <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-3">
          <label className="text-xs text-muted block">Salida desde</label>
          <select value={origenId} onChange={(e) => setOrigenId(e.target.value)} className={CAMPO}>
            <option value="">Elige un portal...</option>
            {ubicaciones.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>

          <div>
            <label className="text-xs text-muted block mb-1">Coste del desplazamiento (€/km)</label>
            <input type="text" inputMode="decimal" value={costeKm} onChange={(e) => setCosteKm(e.target.value)} className={CAMPO} />
            <p className="text-xs text-muted mt-1">Con 0 se elige siempre el precio más bajo, sin mirar la distancia.</p>
          </div>

          <p className="text-xs text-muted">Productos a comprar</p>
          <div className="max-h-52 overflow-y-auto space-y-1">
            {productos.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input type="checkbox" checked={elegidos.includes(p.id)} onChange={() => alternar(p.id)} /> {p.nombre}
              </label>
            ))}
          </div>
        </div>

        {plan && (
          <div className="bg-white border border-black/5 rounded-2xl shadow-sm divide-y divide-black/5">
            {plan.lineas.map((l) => {
              const prov = nombreProveedor(l.proveedorId)
              return (
                <div key={l.productoId} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="text-ink truncate">{nombreProducto(l.productoId)}</p>
                    <p className="text-xs text-muted truncate">{prov?.nombre}{prov?.latitud == null ? ' (online, sin parada)' : ''}</p>
                  </div>
                  <span className="font-medium text-ink shrink-0">{euros(l.precio)}</span>
                </div>
              )
            })}
            <div className="px-5 py-3 text-sm space-y-1">
              <div className="flex justify-between text-muted"><span>Productos</span><span>{euros(plan.precioTotal)}</span></div>
              <div className="flex justify-between text-muted"><span>Desplazamiento ({km(plan.distanciaMetros)})</span><span>{euros(plan.costeViaje)}</span></div>
              <div className="flex justify-between font-semibold text-ink"><span>Coste total</span><span>{euros(plan.costeTotal)}</span></div>
            </div>
          </div>
        )}

        {plan && base && ahorroNeto > 0.005 && (
          <Alert type="success">
            Ahorras {euros(ahorroNeto)} frente a comprar cada producto en su proveedor más barato
            ({euros(base.precioTotal)} + {km(base.distanciaMetros)} = {euros(base.costeTotal)}).
          </Alert>
        )}
        {plan && base && ahorroNeto <= 0.005 && plan.paradas.length > 0 && (
          <Alert type="info">Con este coste por km, comprar en el más barato de cada producto ya es lo óptimo.</Alert>
        )}
        {ruta && paradas.length > 0 && origen && !ruta.porCarretera && (
          <Alert type="warning">Ruta dibujada en línea recta (sin servicio de rutas).</Alert>
        )}
        {resultado && resultado.sinPrecio.length > 0 && (
          <Alert type="warning">Sin precio en proveedores activos: {resultado.sinPrecio.map(nombreProducto).join(', ')}.</Alert>
        )}
        {resultado?.truncado && (
          <Alert type="info">Hay muchos proveedores: se han considerado los 12 más cercanos al portal.</Alert>
        )}
      </div>

      <div className="h-[60vh] order-1 lg:order-2 bg-white border border-black/5 rounded-2xl shadow-sm">
        <Suspense fallback={<Skeleton className="h-full w-full" />}>
          <MapaRuta origen={origen} paradas={paradas} trazado={trazado} otros={otros} />
        </Suspense>
      </div>
    </div>
  )
}
