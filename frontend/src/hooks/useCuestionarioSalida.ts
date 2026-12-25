import { supabase } from '../lib/supabaseClient'

export interface ProductoCuestionario {
  id: string
  nombre: string
  unidad: string
}

const CLAVE_CACHE = 'cuestionario-productos:'

// Productos activos asignados al edificio de un QR. Se cachea para poder
// mostrar el cuestionario sin conexion (la ultima lista conocida).
export function useCuestionarioSalida() {
  const obtenerProductos = async (codigoQr: string): Promise<ProductoCuestionario[]> => {
    if (navigator.onLine) {
      const { data, error } = await supabase
        .from('ubicaciones_portales')
        .select('productos_ubicacion ( productos ( id, nombre, unidad, activo ) )')
        .eq('codigo_qr', codigoQr)
        .single()

      if (!error && data) {
        const filas = (data.productos_ubicacion ?? []) as unknown as { productos: (ProductoCuestionario & { activo: boolean }) | null }[]
        const productos = filas
          .map((f) => f.productos)
          .filter((p): p is ProductoCuestionario & { activo: boolean } => !!p && p.activo)
          .map(({ id, nombre, unidad }) => ({ id, nombre, unidad }))
          .sort((a, b) => a.nombre.localeCompare(b.nombre))
        localStorage.setItem(CLAVE_CACHE + codigoQr, JSON.stringify(productos))
        return productos
      }
    }

    try {
      return JSON.parse(localStorage.getItem(CLAVE_CACHE + codigoQr) ?? '[]') as ProductoCuestionario[]
    } catch {
      return []
    }
  }

  return { obtenerProductos }
}
