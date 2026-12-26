import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { Alert } from '../../components/Alert'

// Alta de cuentas de cliente (portal de solo lectura). Usa la funcion crear-cliente, que solo acepta supervisor/gerencia.
export function TabAccesosCliente() {
  const [cliente, setCliente] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setMensaje(null)
    if (!cliente.trim() || !email.trim()) return setMensaje({ ok: false, texto: 'Indica el nombre del cliente y el email de acceso' })
    if (password.length < 8) return setMensaje({ ok: false, texto: 'La contraseña debe tener al menos 8 caracteres' })

    setGuardando(true)
    const { data, error } = await supabase.functions.invoke('crear-cliente', {
      body: { email: email.trim(), cliente: cliente.trim(), password },
    })
    setGuardando(false)

    if (error || (data && data.error)) {
      return setMensaje({ ok: false, texto: 'Error al crear el acceso: ' + (data?.error ?? error?.message ?? 'desconocido') })
    }

    setMensaje({ ok: true, texto: `Acceso creado para ${cliente.trim()}. Recuerda asignar este nombre en Rentabilidad → Editar (campo Cliente) a sus edificios.` })
    setCliente('')
    setEmail('')
    setPassword('')
  }

  return (
    <div className="space-y-4 max-w-xl">
      <div className="bg-white border border-black/5 rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h3 className="font-display font-bold text-ink text-sm">Nuevo acceso de cliente</h3>
          <p className="text-xs text-muted">El cliente entra con este email y contraseña y ve solo los edificios cuyo campo Cliente coincida con el nombre indicado.</p>
        </div>

        {mensaje && <Alert type={mensaje.ok ? 'success' : 'error'}>{mensaje.texto}</Alert>}

        <form onSubmit={enviar} className="space-y-3">
          <input value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre del cliente (empresa)" className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email de acceso" className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña inicial (mín. 8 caracteres)" className="w-full border border-black/10 rounded-lg px-3 py-2 text-sm" />
          <button type="submit" disabled={guardando} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40">
            {guardando ? 'Creando…' : 'Crear acceso'}
          </button>
        </form>
      </div>
    </div>
  )
}
