import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { notificarStaff } from '../lib/notificaciones'
import { bajoUmbral, construirChecklist, puntuar, UMBRAL_CALIDAD, type ItemChecklist, type ProductoChecklist, type ItemInspeccionBase } from '../lib/calidad'
import { useAuth } from './useAuth'

export interface EdificioInspeccion {
  id: string
  nombre: string
}

export interface RespuestaEnvio {
  clave: string
  ok: boolean
  foto: File | null
}

// Edificios donde la empleada tiene turnos
export function useMisEdificiosInspeccion() {
  const { perfil } = useAuth()
  const [edificios, setEdificios] = useState<EdificioInspeccion[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    if (!perfil) return
    let cancelado = false
    async function cargar() {
      const { data } = await supabase
        .from('turnos')
        .select('ubicacion_id, ubicaciones_portales ( nombre )')
        .eq('empleada_id', perfil!.id)
      if (cancelado) return
      const mapa = new Map<string, string>()
      for (const t of (data ?? []) as unknown as { ubicacion_id: string; ubicaciones_portales: { nombre: string } | null }[]) {
        mapa.set(t.ubicacion_id, t.ubicaciones_portales?.nombre ?? 'Edificio')
      }
      setEdificios([...mapa].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre)))
      setCargando(false)
    }
    cargar()
    return () => {
      cancelado = true
    }
  }, [perfil])

  return { edificios, cargando }
}

// Checklist semanal de un edificio y la inspeccion ya hecha esta semana (si existe)
export function useChecklistSemanal(ubicacionId: string, nombreEdificio: string, semana: string) {
  const { perfil } = useAuth()
  const [checklist, setChecklist] = useState<ItemChecklist[]>([])
  const [inspeccion, setInspeccion] = useState<{ puntuacion: number } | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    const [prod, its, insp] = await Promise.all([
      supabase.from('productos_ubicacion').select('productos ( id, nombre, unidad, activo )').eq('ubicacion_id', ubicacionId),
      supabase.from('items_inspeccion').select('id, texto, requiere_foto').eq('ubicacion_id', ubicacionId).eq('activo', true).order('created_at', { ascending: true }),
      supabase.from('inspecciones').select('puntuacion').eq('ubicacion_id', ubicacionId).eq('semana', semana).maybeSingle(),
    ])

    const productos = ((prod.data ?? []) as unknown as { productos: ProductoChecklist | null }[])
      .map((f) => f.productos)
      .filter((p): p is ProductoChecklist => !!p)
    const items = (its.data ?? []) as ItemInspeccionBase[]

    setChecklist(construirChecklist(productos, items))
    setInspeccion(insp.data ? { puntuacion: insp.data.puntuacion as number } : null)
    setCargando(false)
  }, [ubicacionId, semana])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardar = async (respuestas: RespuestaEnvio[]): Promise<{ ok: boolean; mensaje: string }> => {
    if (!perfil) return { ok: false, mensaje: 'Sesión no válida' }
    const porClave = new Map(respuestas.map((r) => [r.clave, r]))

    const sinFoto = checklist.filter((it) => it.requiereFoto && !porClave.get(it.clave)?.foto)
    if (sinFoto.length > 0) return { ok: false, mensaje: `Falta la foto en ${sinFoto.length} ítem(s)` }

    setGuardando(true)
    const puntuacion = puntuar(checklist.map((it) => porClave.get(it.clave)?.ok ?? false))

    // Fotos primero: si fallan, no queda una inspeccion a medias
    const fotos = new Map<string, string>()
    for (const it of checklist) {
      const foto = porClave.get(it.clave)?.foto
      if (!foto) continue
      const extension = foto.name.split('.').pop() || 'jpg'
      const ruta = `${perfil.id}/inspeccion/${Date.now()}-${fotos.size}.${extension}`
      const { error } = await supabase.storage.from('fichajes').upload(ruta, foto)
      if (error) {
        setGuardando(false)
        return { ok: false, mensaje: 'Error subiendo una foto: ' + error.message }
      }
      // Se guarda la ruta dentro del bucket privado; las URLs firmadas se generan al mostrarlas
      fotos.set(it.clave, ruta)
    }

    const { data: cabecera, error: errCabecera } = await supabase
      .from('inspecciones')
      .insert({ ubicacion_id: ubicacionId, empleada_id: perfil.id, semana, puntuacion })
      .select('id')
      .single()
    if (errCabecera || !cabecera) {
      setGuardando(false)
      const yaHecha = errCabecera?.code === '23505'
      return { ok: false, mensaje: yaHecha ? 'Este edificio ya está inspeccionado esta semana' : 'Error al guardar: ' + errCabecera?.message }
    }

    const { error: errRespuestas } = await supabase.from('inspeccion_respuestas').insert(
      checklist.map((it) => ({
        inspeccion_id: cabecera.id,
        clave: it.clave,
        descripcion: it.descripcion,
        ok: porClave.get(it.clave)?.ok ?? false,
        requiere_foto: it.requiereFoto,
        foto_url: fotos.get(it.clave) ?? null,
      })),
    )
    if (errRespuestas) {
      await supabase.from('inspecciones').delete().eq('id', cabecera.id)
      setGuardando(false)
      return { ok: false, mensaje: 'Error al guardar las respuestas: ' + errRespuestas.message }
    }

    if (bajoUmbral(puntuacion)) {
      notificarStaff(`Inspección de ${nombreEdificio} con ${puntuacion} % (mínimo ${UMBRAL_CALIDAD} %)`, '/admin/informes')
    }
    setGuardando(false)
    await cargar()
    return { ok: true, mensaje: `Inspección guardada: ${puntuacion} %` }
  }

  return { checklist, inspeccion, cargando, guardando, guardar }
}
