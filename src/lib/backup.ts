// Sauvegarde / restauration JSON complète, avec validation et protection contre les doublons.
import { db, TABLE_NAMES, DB_VERSION, getKV, setKV } from '../db/db'

export const BACKUP_APP = '2027-nouvelle-ere'

export interface BackupFile {
  app: typeof BACKUP_APP
  format: 1
  dbVersion: number
  createdAt: string
  checksum: string
  counts: Record<string, number>
  tables: Record<string, unknown[]>
}

// Les Blob (photos) sont encodés en data URL avec un marqueur.
const BLOB_MARK = '__blob__'

async function blobToDataURL(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`
}

function dataURLToBlob(url: string): Blob {
  const [head, data] = url.split(',')
  const type = head.slice(5).split(';')[0]
  const bin = atob(data)
  const arr = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
  return new Blob([arr], { type })
}

async function encode(v: unknown): Promise<unknown> {
  if (typeof Blob !== 'undefined' && v instanceof Blob) return { [BLOB_MARK]: await blobToDataURL(v) }
  if (Array.isArray(v)) return Promise.all(v.map(encode))
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(v)) out[k] = await encode(x)
    return out
  }
  return v
}

function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (typeof o[BLOB_MARK] === 'string' && Object.keys(o).length === 1) return dataURLToBlob(o[BLOB_MARK] as string)
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(o)) out[k] = decode(x)
    return out
  }
  return v
}

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Tables exclues de la sauvegarde : aucune. Le PIN (haché) fait partie des réglages. */
export async function createBackup(): Promise<BackupFile> {
  const tables: Record<string, unknown[]> = {}
  const counts: Record<string, number> = {}
  for (const name of TABLE_NAMES) {
    const rows = await db.table(name).toArray()
    tables[name] = (await encode(rows)) as unknown[]
    counts[name] = rows.length
  }
  const checksum = await sha256(JSON.stringify(tables))
  return { app: BACKUP_APP, format: 1, dbVersion: DB_VERSION, createdAt: new Date().toISOString(), checksum, counts, tables }
}

export interface ValidationResult {
  ok: boolean
  errors: string[]
  backup?: BackupFile
  alreadyImported?: boolean
}

const KEY_FIELD: Record<string, string> = { kv: 'key', achievements: 'key' }

export async function validateBackup(raw: unknown): Promise<ValidationResult> {
  const errors: string[] = []
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['Le fichier n’est pas un objet JSON valide.'] }
  const b = raw as Partial<BackupFile>
  if (b.app !== BACKUP_APP) errors.push('Ce fichier n’est pas une sauvegarde de 2027 — Nouvelle Ère.')
  if (b.format !== 1) errors.push('Format de sauvegarde non pris en charge.')
  if (typeof b.dbVersion !== 'number' || b.dbVersion > DB_VERSION) errors.push('La sauvegarde provient d’une version plus récente de l’application.')
  if (!b.tables || typeof b.tables !== 'object') errors.push('Aucune donnée trouvée dans la sauvegarde.')
  if (errors.length) return { ok: false, errors }
  for (const [name, rows] of Object.entries(b.tables!)) {
    if (!TABLE_NAMES.includes(name)) {
      errors.push(`Table inconnue : ${name}`)
      continue
    }
    if (!Array.isArray(rows)) {
      errors.push(`Table ${name} invalide.`)
      continue
    }
    const kf = KEY_FIELD[name] || 'id'
    const seen = new Set<string>()
    for (const r of rows) {
      const key = r && typeof r === 'object' ? (r as Record<string, unknown>)[kf] : undefined
      if (typeof key !== 'string' || !key) {
        errors.push(`Enregistrement sans identifiant dans ${name}.`)
        break
      }
      if (seen.has(key)) {
        errors.push(`Identifiant en double dans ${name}.`)
        break
      }
      seen.add(key)
    }
  }
  if (b.checksum) {
    const actual = await sha256(JSON.stringify(b.tables))
    if (actual !== b.checksum) errors.push('Somme de contrôle invalide : le fichier a été modifié ou est corrompu.')
  }
  if (errors.length) return { ok: false, errors }
  const imported = await getKV<string[]>('importedBackups', [])
  return { ok: true, errors: [], backup: b as BackupFile, alreadyImported: imported.includes(b.checksum!) }
}

/** Remplace toutes les données par celles de la sauvegarde (après validation et confirmation côté interface). */
export async function restoreBackup(b: BackupFile) {
  const imported = await getKV<string[]>('importedBackups', [])
  await db.transaction('rw', TABLE_NAMES.map((n) => db.table(n)), async () => {
    for (const name of TABLE_NAMES) await db.table(name).clear()
    for (const [name, rows] of Object.entries(b.tables)) {
      if (!TABLE_NAMES.includes(name)) continue
      await db.table(name).bulkPut(decode(rows) as unknown[])
    }
  })
  await setKV('importedBackups', [...new Set([...imported, b.checksum])])
  await setKV('lastRestoreAt', new Date().toISOString())
}

export function downloadJSON(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
