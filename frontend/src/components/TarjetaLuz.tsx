import type { HTMLAttributes, MouseEvent } from 'react'

export function TarjetaLuz({ className = '', onMouseMove, ...resto }: HTMLAttributes<HTMLDivElement>) {
  const alMover = (e: MouseEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - caja.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - caja.top}px`)
    onMouseMove?.(e)
  }
  return <div {...resto} onMouseMove={alMover} className={`glass luz rounded-3xl ${className}`} />
}
