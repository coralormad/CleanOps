import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  onCerrar: () => void
  /** Con false, tocar fuera no cierra: para formularios donde se perderían las respuestas */
  cerrarAlTocarFuera?: boolean
  children: ReactNode
}

// <dialog> nativo: atrapa el foco, cierra con Escape y se pinta por encima de todo
export function Modal({ titulo, onCerrar, cerrarAlTocarFuera = true, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const tituloId = useId()

  useEffect(() => {
    const dialogo = ref.current
    if (dialogo && !dialogo.open) dialogo.showModal()
    return () => dialogo?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={tituloId}
      className="dialogo"
      onCancel={(e) => {
        e.preventDefault()
        onCerrar()
      }}
      onClick={(e) => {
        if (cerrarAlTocarFuera && e.target === e.currentTarget) onCerrar()
      }}
    >
      <div>
        <div className="sticky top-0 z-10 bg-[#fff] flex items-center justify-between gap-3 pl-5 pr-3 py-2.5 border-b border-black/5">
          <h3 id={tituloId} className="font-display font-bold text-ink">{titulo}</h3>
          <button type="button" onClick={onCerrar} className="w-11 h-11 -mr-1 grid place-items-center rounded-full text-muted hover:text-ink hover:bg-black/5" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </dialog>
  )
}
