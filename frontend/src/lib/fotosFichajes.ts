import { supabase } from './supabaseClient'

const SEGUNDOS_VALIDEZ = 3600

// Los fichajes antiguos guardan la URL publica completa; los nuevos, solo la ruta dentro del bucket.
function rutaFoto(valor: string) {
  const marca = '/object/public/fichajes/'
  const i = valor.indexOf(marca)
  return i === -1 ? valor : decodeURIComponent(valor.slice(i + marca.length))
}

// Sustituye las fotos guardadas por enlaces firmados temporales. Si uno falla, la foto queda sin mostrar.
export async function firmarFotos(fichajes: { foto_antes_url: string | null; foto_despues_url: string | null }[]) {
  const valores = fichajes.flatMap((f) => [f.foto_antes_url, f.foto_despues_url]).filter((v): v is string => !!v)
  if (valores.length === 0) return

  const { data, error } = await supabase.storage.from('fichajes').createSignedUrls(valores.map(rutaFoto), SEGUNDOS_VALIDEZ)
  if (error) console.error('Error firmando fotos', error)

  const enlaces = new Map<string, string>()
  data?.forEach((d, i) => {
    if (d.signedUrl) enlaces.set(valores[i], d.signedUrl)
  })
  for (const f of fichajes) {
    f.foto_antes_url = f.foto_antes_url ? (enlaces.get(f.foto_antes_url) ?? null) : null
    f.foto_despues_url = f.foto_despues_url ? (enlaces.get(f.foto_despues_url) ?? null) : null
  }
}
