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
  const [entrando, setEntrando] = useState(false)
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

    setEntrando(true)
    const loginError = await iniciarSesion(email, password)
    setEntrando(false)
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
    <div className="min-h-dvh flex items-center justify-center px-4">
      <FondoAurora />
      <div className="w-full max-w-sm entrar">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center mb-4">
            <span className="font-display font-extrabold text-white text-2xl">V</span>
          </div>
          <h1 className="font-display font-bold text-xl text-ink">Vite Servicios</h1>
          <p className="text-sm text-muted">Fichaje y evidencia</p>
        </div>

        <form onSubmit={handleSubmit} className="glass rounded-2xl p-6 space-y-4">
          <label className="block">
            <span className="text-sm text-ink block mb-1.5">Correo corporativo</span>
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2.5 text-sm"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm text-ink block mb-1.5">Contraseña</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-black/10 rounded-lg px-3 py-2.5 text-sm"
              required
            />
          </label>
          {error && <p role="alert" className="aparecer text-danger text-sm">{error}</p>}
          <button
            type="submit"
            disabled={entrando}
            className="w-full h-12 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl px-3"
          >
            {entrando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  )
}