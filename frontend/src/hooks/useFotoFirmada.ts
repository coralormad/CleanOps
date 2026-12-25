import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const MARCA_URL_PUBLICA = '/storage/v1/object/public/fichajes/'
const SEGUNDOS_VALIDEZ = 3600

// Los fichajes nuevos guardan la ruta dentro del bucket; los antiguos guardaron la URL publica completa.
export function rutaDeFoto(valor: string): string {
  const posicion = valor.indexOf(MARCA_URL_PUBLICA)
  if (posicion < 0) return valor
  return decodeURIComponent(valor.slice(posicion + MARCA_URL_PUBLICA.length).split('?')[0])
}

interface Resultado {
  valor: string
  url: string | null
}

// El bucket `fichajes` es privado: la foto se muestra con una URL firmada que caduca.
export function useFotoFirmada(valor: string | null): { url: string | null; cargando: boolean } {
  const [resultado, setResultado] = useState<Resultado | null>(null)

  useEffect(() => {
    if (!valor) return
    let vigente = true
    supabase.storage
      .from('fichajes')
      .createSignedUrl(rutaDeFoto(valor), SEGUNDOS_VALIDEZ)
      .then(({ data, error }) => {
        if (error) console.error('Error firmando foto', error)
        if (vigente) setResultado({ valor, url: error ? null : data.signedUrl })
      })
    return () => {
      vigente = false
    }
  }, [valor])

  // Si el valor cambio y la nueva firma aun no llego, se considera cargando
  const actual = valor && resultado?.valor === valor ? resultado : null
  return { url: actual?.url ?? null, cargando: !!valor && !actual }
}
