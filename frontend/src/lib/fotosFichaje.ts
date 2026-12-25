import { supabase } from './supabaseClient'

// Las fotos de fichaje viven en un bucket privado. La base de datos guarda la ruta dentro del bucket;
// solo se generan URLs firmadas y temporales al mostrarlas a staff.
const BUCKET_FOTOS = 'fichajes'
const CADUCIDAD_URL_SEGUNDOS = 3600

// Los fichajes antiguos guardan la URL publica completa, que deja de abrir con el bucket privado: se extrae la ruta.
function rutaFoto(valor: string): string {
  const marca = '/object/public/fichajes/'
  const i = valor.indexOf(marca)
  return i === -1 ? valor : decodeURIComponent(valor.slice(i + marca.length))
}

export async function obtenerUrlFoto(valor: string | null): Promise<string | null> {
  if (!valor) return null

  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrl(rutaFoto(valor), CADUCIDAD_URL_SEGUNDOS)
  if (error) {
    console.error('Error generando URL firmada de foto', error)
    return null
  }
  return data.signedUrl
}

export { BUCKET_FOTOS }
