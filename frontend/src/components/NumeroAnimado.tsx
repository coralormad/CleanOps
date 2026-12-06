import { useEffect, useState } from 'react'

interface Props {
  valor: number
  duracion?: number
}

export function NumeroAnimado({ valor, duracion = 900 }: Props) {
  const [actual, setActual] = useState(0)

  useEffect(() => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducir) {
      requestAnimationFrame(() => setActual(valor))
      return
    }
    const inicio = performance.now()
    let id = 0
    const paso = (ahora: number) => {
      const t = Math.min((ahora - inicio) / duracion, 1)
      const suave = 1 - Math.pow(1 - t, 3)
      setActual(Math.round(valor * suave))
      if (t < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [valor, duracion])

  return <>{actual}</>
}
