import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Rol = 'empleada' | 'admin'

interface Props {
  rol: Rol
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="bg-white border border-black/5 rounded-2xl shadow-sm p-5">
      <h2 className="font-display font-bold text-ink mb-2">{titulo}</h2>
      <div className="text-sm text-muted space-y-2">{children}</div>
    </section>
  )
}

function TabGeneral({ rol }: Props) {
  if (rol === 'empleada') {
    return (
      <div className="space-y-4">
        <Tarjeta titulo="Fichar">
          <p>Escanea el QR del portal para fichar la entrada y la salida. Si no tienes cobertura, el fichaje se guarda en el móvil y se envía cuando vuelva la conexión.</p>
          <p>Si fichas fuera del radio del edificio, el fichaje se registra igualmente y queda marcado para que lo revise el equipo de gestión.</p>
        </Tarjeta>
        <Tarjeta titulo="Horario, historial y justificantes">
          <p>En <strong>Mi horario</strong> ves tus turnos, en <strong>Historial</strong> tus fichajes y en <strong>Justificantes</strong> puedes pedir vacaciones, bajas o asuntos propios.</p>
        </Tarjeta>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Tarjeta titulo="Fichajes y empleadas">
        <p>En <strong>Control de Fichajes</strong> filtras por fecha y edificio, y ves los fichajes fuera de radio. En <strong>Empleadas</strong> gestionas altas, bajas y datos.</p>
      </Tarjeta>
      <Tarjeta titulo="Solicitudes e informes">
        <p>En <strong>Solicitudes</strong> apruebas o rechazas justificantes. En <strong>Informes</strong> exportas horas y fichajes a CSV (se abre con Excel).</p>
      </Tarjeta>
    </div>
  )
}

function TabReposicion({ rol }: Props) {
  if (rol === 'empleada') {
    return (
      <div className="space-y-4">
        <Tarjeta titulo="Cómo pedir productos">
          <p>Entra en <Link to="/reposicion" className="text-primary font-medium">Reposición</Link>, elige el producto, el edificio y la cantidad (número entero) y, si quieres, añade una nota. Al enviarla, el equipo de gestión recibe un aviso.</p>
        </Tarjeta>
        <Tarjeta titulo="Estados de la solicitud">
          <p><strong>Pendiente</strong>: esperando revisión. <strong>Aprobada</strong>: se comprará o preparará. <strong>Entregada</strong>: ya está en el edificio. <strong>Rechazada</strong>: no se atenderá.</p>
          <p>Recibes una notificación cada vez que cambia el estado y puedes ver todas tus solicitudes en Reposición, Historial y Justificantes.</p>
        </Tarjeta>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Tarjeta titulo="Gestionar solicitudes">
        <p>En <Link to="/admin/reposicion" className="text-primary font-medium">Reposición</Link> pasas cada solicitud de <strong>pendiente</strong> a <strong>aprobada</strong> y luego a <strong>entregada</strong>, o la rechazas. La empleada recibe una notificación en cada cambio. También puedes aprobar desde el Dashboard y desde Solicitudes.</p>
      </Tarjeta>
      <Tarjeta titulo="Catálogo, proveedores y precios">
        <p>En las pestañas <strong>Productos</strong>, <strong>Comparativo</strong>, <strong>Proveedores</strong> y <strong>Ruta de compra</strong> mantienes el catálogo, comparas precios y planificas la compra. La página <strong>Precios</strong> valora las solicitudes con los descuentos por volumen.</p>
      </Tarjeta>
      <Tarjeta titulo="Informes">
        <p>En <strong>Informes → Reposición</strong> ves resúmenes por estado, producto, edificio y empleada, la evolución semanal y la exportación a CSV.</p>
      </Tarjeta>
    </div>
  )
}

export function AyudaPage({ rol }: Props) {
  const [tab, setTab] = useState<'general' | 'reposicion'>('general')

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-black/5">
        {([['general', 'General'], ['reposicion', 'Reposición']] as const).map(([id, etiqueta]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${tab === id ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>
            {etiqueta}
          </button>
        ))}
      </div>
      {tab === 'general' && <TabGeneral rol={rol} />}
      {tab === 'reposicion' && <TabReposicion rol={rol} />}
    </div>
  )
}
