import { useFotoFirmada } from '../hooks/useFotoFirmada'
import { Skeleton } from './Skeleton'

interface Props {
  valor: string
  alt: string
}

const TAMANO = 'w-28 h-28 rounded-xl'

export function FotoFichaje({ valor, alt }: Props) {
  const { url, cargando } = useFotoFirmada(valor)

  if (cargando) return <Skeleton className={TAMANO} />
  if (!url) {
    return <div className={`${TAMANO} border border-black/5 flex items-center justify-center text-xs text-muted text-center p-2`}>Foto no disponible</div>
  }
  return <img src={url} alt={alt} loading="lazy" className={`${TAMANO} object-cover transition-transform hover:scale-105 cursor-pointer border border-black/5`} />
}
