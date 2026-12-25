import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FondoAurora } from '../components/FondoAurora'
import { useAuth } from '../hooks/useAuth'

// Solo rutas internas: evita redirecciones a otros sitios y bucles con /login
function rutaSegura(desde: unknown): string {
  if (typeof desde !== 'string') return '/'
  if (!desde.startsWith('/') || desde.startsWith('//') || desde.startsWith('/login')) return '/'
  return desde
}

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!navigator.onLine) {
      setError('Sin conexión a internet. Necesitas red para iniciar sesión la primera vez.')
      return
    }

    const loginError = await iniciarSesion(email, password)
    if (loginError) {
      if (loginError.message.toLowerCase().includes('fetch')) {
        setError('No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.')
      } else {
        setError('Correo o contraseña incorrectos.')
      }
      return
    }
    navigate(rutaSegura((location.state as { desde?: unknown } | null)?.desde), { replace: true })
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <FondoAurora />
      <div className="w-full max-w-sm entrar">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-accent shadow-xl shadow-accent/30 flex items-center justify-center mb-4">
            <span className="font-display font-extrabold text-white text-2xl">V</span>
          </div>
          <h1 className="font-display font-bold text-xl text-ink">Vite Servicios</h1>
          <p className="text-sm text-muted">Fichaje y evidencia</p>
        </div>

        <form onSubmit={handleSubmit} className="glass rounded-3xl p-6 space-y-4">
          <input
            type="email"
            placeholder="Correo corporativo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-black/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-black/10 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            required
          />
          {error && <p className="text-danger text-sm">{error}</p>}
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-primary to-accent hover:brightness-110 shadow-lg shadow-accent/30 transition text-white font-medium rounded-xl px-3 py-2.5"
          >
            Entrar
          </button>
        </form>
      </div>
    </div>
  )
}