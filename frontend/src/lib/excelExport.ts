interface Hoja {
  nombre: string
  filas: Record<string, string | number>[]
}

// La libreria se carga al exportar, no al abrir la app
export async function descargarExcel(nombreArchivo: string, hojas: Hoja[]) {
  const hojasConDatos = hojas.filter((hoja) => hoja.filas.length > 0)
  if (hojasConDatos.length === 0) return

  const { default: escribirExcel } = await import('write-excel-file/browser')

  const libro = hojasConDatos.map((hoja) => {
    const columnas = Object.keys(hoja.filas[0])
    return {
      sheet: hoja.nombre.slice(0, 31),
      data: [
        columnas.map((col) => ({ value: col, fontWeight: 'bold' as const })),
        ...hoja.filas.map((fila) => columnas.map((col) => fila[col] ?? null)),
      ],
      columns: columnas.map((col) => {
        const maxLen = Math.max(col.length, ...hoja.filas.map((fila) => String(fila[col] ?? '').length))
        return { width: Math.min(maxLen + 2, 40) }
      }),
    }
  })

  await escribirExcel(libro).toFile(nombreArchivo)
}
