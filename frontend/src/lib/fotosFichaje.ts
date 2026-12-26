import { supabase } from './supabaseClient'

// Las fotos de fichaje viven en un bucket privado. La base de datos guarda la ruta dentro del bucket;
// solo se generan URLs firmadas y temporales al mostrarlas a staff.
const BUCKET_FOTOS = 'fichajes'
const CADUCIDAD_URL_SEGUNDOS = 3600

const MARCA_URL_PUBLICA = '/storage/v1/object/public/' + BUCKET_FOTOS + '/'

// Fichajes antiguos guardaron una URL publica completa: con el bucket privado esa URL ya no abre,
// asi que se extrae la ruta y se firma igual que las nuevas.
export function rutaDeFoto(valor: string): string {
  const posicion = valor.indexOf(MARCA_URL_PUBLICA)
  if (posicion < 0) return valor
  return decodeURIComponent(valor.slice(posicion + MARCA_URL_PUBLICA.length).split('?')[0])
}

export async function obtenerUrlFoto(valor: string | null): Promise<string | null> {
  if (!valor) return null
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrl(rutaDeFoto(valor), CADUCIDAD_URL_SEGUNDOS)
  if (error) {
    console.error('Error generando URL firmada de foto', error)
    return null
  }
  return data.signedUrl
}

export { BUCKET_FOTOS }
