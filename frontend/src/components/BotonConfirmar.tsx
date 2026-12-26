import { useEffect, useState, type ReactNode } from 'react'

interface Props {
  onConfirmar: () => void
  children: ReactNode
  /** Texto del segundo paso, p. ej. "¿Eliminar?" */
  pregunta: string
  className?: string
  'aria-label'?: string
}

const ESPERA_MS = 3000

// Acción destructiva en dos toques: el primero pregunta, el segundo ejecuta. Vuelve solo a su estado inicial.
export function BotonConfirmar({ onConfirmar, children, pregunta, className = '', 'aria-label': etiqueta }: Props) {
  const [preguntando, setPreguntando] = useState(false)

  useEffect(() => {
    if (!preguntando) return
    const id = setTimeout(() => setPreguntando(false), ESPERA_MS)
    return () => clearTimeout(id)
  }, [preguntando])

  const alPulsar = () => {
    if (!preguntando) return setPreguntando(true)
    setPreguntando(false)
    onConfirmar()
  }

  return (
    <button
      type="button"
      onClick={alPulsar}
      onBlur={() => setPreguntando(false)}
      aria-label={preguntando ? undefined : etiqueta}
      className={`shrink-0 whitespace-nowrap rounded-lg text-xs font-medium ${preguntando ? 'bg-danger text-white px-3 py-1.5' : 'text-danger hover:bg-danger-bg ' + className}`}
    >
      {preguntando ? pregunta : children}
    </button>
  )
}
