import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  titulo: string
  onCerrar: () => void
  children: ReactNode
}

export function Modal({ titulo, onCerrar, children }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onCerrar} />

      <div className="relative bg-white border border-black/5 rounded-2xl shadow-lg w-full max-w-md animate-fade-in-up">
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/5">
          <h3 className="font-display font-bold text-ink text-sm">{titulo}</h3>
          <button onClick={onCerrar} className="text-muted hover:text-ink transition-colors" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}