import { supabase } from './supabaseClient'

// Las fotos de fichaje viven en un bucket privado. La base de datos guarda la ruta dentro del bucket;
// solo se generan URLs firmadas y temporales al mostrarlas a staff.
const BUCKET_FOTOS = 'fichajes'
const CADUCIDAD_URL_SEGUNDOS = 3600

// Fichajes antiguos guardaron una URL publica completa; se devuelve tal cual (ver docs de seguridad F1).
export function esUrlPublicaLegada(valor: string): boolean {
  return /^https?:\/\//.test(valor)
}

export async function obtenerUrlFoto(valor: string | null): Promise<string | null> {
  if (!valor) return null
  if (esUrlPublicaLegada(valor)) return valor

  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrl(valor, CADUCIDAD_URL_SEGUNDOS)
  if (error) {
    console.error('Error generando URL firmada de foto', error)
    return null
  }
  return data.signedUrl
}

export { BUCKET_FOTOS }
