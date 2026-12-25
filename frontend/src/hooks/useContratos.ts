import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

export interface Contrato {
  ubicacion_id: string
  cliente: string | null
  ingreso_mensual: number
  coste_hora: number
}

export function useContratos() {
  const [contratos, setContratos] = useState<Contrato[]>([])
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    const { data, error } = await supabase.from('contratos').select('ubicacion_id, cliente, ingreso_mensual, coste_hora')
    if (!error && data) setContratos(data as Contrato[])
    setCargando(false)
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const guardar = async (c: Contrato) => {
    if (!(c.ingreso_mensual >= 0) || !(c.coste_hora >= 0)) return { ok: false, mensaje: 'Los importes no pueden ser negativos' }
    const { error } = await supabase
      .from('contratos')
      .upsert({ ...c, cliente: c.cliente?.trim() || null, updated_at: new Date().toISOString() }, { onConflict: 'ubicacion_id' })
    if (error) return { ok: false, mensaje: 'Error al guardar el contrato: ' + error.message }
    await cargar()
    return { ok: true, mensaje: 'Contrato guardado' }
  }

  return { contratos, cargando, guardar }
}
