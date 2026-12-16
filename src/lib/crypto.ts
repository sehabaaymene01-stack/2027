// Cryptographie locale (Web Crypto API).
// - PIN : haché avec PBKDF2 (SHA-256, 150 000 itérations, sel aléatoire). Le PIN protège l'accès à l'interface,
//   il NE chiffre PAS la base IndexedDB.
// - Sauvegardes chiffrées : AES-GCM 256 bits, clé dérivée du mot de passe par PBKDF2.

const ITER = 150_000
const enc = new TextEncoder()

const toB64 = (u: Uint8Array) => {
  let s = ''
  u.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s)
}
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function pbkdf2Bits(secret: string, salt: Uint8Array, iterations = ITER): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
}

export interface PinRecord {
  salt: string
  hash: string
  iterations: number
}

export async function hashPin(pin: string): Promise<PinRecord> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const bits = await pbkdf2Bits(pin, salt)
  return { salt: toB64(salt), hash: toB64(new Uint8Array(bits)), iterations: ITER }
}

export async function verifyPin(pin: string, rec: PinRecord): Promise<boolean> {
  const bits = await pbkdf2Bits(pin, fromB64(rec.salt), rec.iterations)
  const a = new Uint8Array(bits)
  const b = fromB64(rec.hash)
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export interface EncryptedPayload {
  app: '2027-nouvelle-ere'
  encrypted: true
  alg: 'AES-GCM'
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  iv: string
  data: string
}

async function aesKey(password: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encryptJSON(obj: unknown, password: string): Promise<EncryptedPayload> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await aesKey(password, salt, ITER)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))
  return { app: '2027-nouvelle-ere', encrypted: true, alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iterations: ITER, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(ct)) }
}

export async function decryptJSON(p: EncryptedPayload, password: string): Promise<unknown> {
  const key = await aesKey(password, fromB64(p.salt), p.iterations)
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(p.iv) as BufferSource }, key, fromB64(p.data) as BufferSource)
    return JSON.parse(new TextDecoder().decode(pt))
  } catch {
    throw new Error('Mot de passe incorrect ou fichier endommagé.')
  }
}

export function isEncryptedPayload(x: unknown): x is EncryptedPayload {
  return !!x && typeof x === 'object' && (x as EncryptedPayload).encrypted === true && typeof (x as EncryptedPayload).data === 'string'
}
