import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export interface RespuestaCuestionario {
  productoId: string
  usado: boolean
  cantidadAprox: number | null
}

// Cuestionario cuyo fichaje ya se guardo pero cuyo envio fallo
export interface CuestionarioPendiente {
  id: string
  fichajeId: string
  empleadaId: string
  ubicacionId: string
  respuestas: RespuestaCuestionario[]
}

// Posicion tomada en el momento del fichaje (no al sincronizar)
export interface PosicionCapturada {
  latitud: number
  longitud: number
}

export interface FichajePendiente {
  id: string
  empleadaId: string
  codigoQr: string
  tipo: 'entrada' | 'salida'
  fotoBlob: Blob | null
  fotoNombre: string | null
  fechaHoraDispositivo: string
  // Los fichajes encolados antes de este campo no lo tienen: se envian sin GPS
  posicion?: PosicionCapturada | null
  cuestionario?: RespuestaCuestionario[]
}

interface FichajesDB extends DBSchema {
  'pending-checkins': {
    key: string
    value: FichajePendiente
  }
  'pending-cuestionarios': {
    key: string
    value: CuestionarioPendiente
  }
}

let dbPromise: Promise<IDBPDatabase<FichajesDB>> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<FichajesDB>('cleanops-offline', 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pending-checkins')) db.createObjectStore('pending-checkins', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('pending-cuestionarios')) db.createObjectStore('pending-cuestionarios', { keyPath: 'id' })
      },
    })
  }
  return dbPromise
}

export async function encolarFichaje(item: FichajePendiente) {
  const db = await getDB()
  await db.put('pending-checkins', item)
}

export async function obtenerFichajesPendientes(): Promise<FichajePendiente[]> {
  const db = await getDB()
  return db.getAll('pending-checkins')
}

export async function eliminarFichajePendiente(id: string) {
  const db = await getDB()
  await db.delete('pending-checkins', id)
}

export async function encolarCuestionario(item: CuestionarioPendiente) {
  const db = await getDB()
  await db.put('pending-cuestionarios', item)
}

export async function obtenerCuestionariosPendientes(): Promise<CuestionarioPendiente[]> {
  const db = await getDB()
  return db.getAll('pending-cuestionarios')
}

export async function eliminarCuestionarioPendiente(id: string) {
  const db = await getDB()
  await db.delete('pending-cuestionarios', id)
}
