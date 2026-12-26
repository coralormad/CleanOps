import { useEffect, useRef, useState } from 'react'

interface Props {
  valor: number
  duracion?: number
}

// Muestra el valor al instante; solo anima cuando el dato cambia de verdad (p. ej. alguien ficha en directo)
export function NumeroAnimado({ valor, duracion = 300 }: Props) {
  const [actual, setActual] = useState(valor)
  const mostradoRef = useRef(valor)

  useEffect(() => {
    const desde = mostradoRef.current
    if (desde === valor) return
    const instantaneo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const inicio = performance.now()
    let id = 0
    const paso = (ahora: number) => {
      const t = instantaneo ? 1 : Math.min(Math.max((ahora - inicio) / duracion, 0), 1)
      const suave = 1 - Math.pow(1 - t, 3)
      mostradoRef.current = Math.round(desde + (valor - desde) * suave)
      setActual(mostradoRef.current)
      if (t < 1) id = requestAnimationFrame(paso)
    }
    id = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(id)
  }, [valor, duracion])

  return <>{actual}</>
}
