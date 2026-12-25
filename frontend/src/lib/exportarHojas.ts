import { descargarCSV } from './csvExport'

export interface HojaExport {
  nombre: string
  filas: Record<string, string | number>[]
}

// Un CSV no tiene hojas: cada hoja con datos se descarga como un archivo propio.
// Si solo hay una hoja, el archivo se llama como nombreBase; si hay varias, nombreBase-hoja.
export function descargarHojas(nombreBase: string, hojas: HojaExport[]) {
  const conDatos = hojas.filter((h) => h.filas.length > 0)
  const varias = conDatos.length > 1

  for (const hoja of conDatos) {
    const sufijo = varias ? '-' + hoja.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') : ''
    descargarCSV(nombreBase + sufijo + '.csv', hoja.filas)
  }
}
