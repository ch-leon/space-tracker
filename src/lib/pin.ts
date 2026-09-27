/**
 * Parent PIN hashing (BAK-340).
 * Interim salted SHA-256 via Web Crypto — stronger than client hashStr numbers.
 */

function bufToB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

function b64ToBytes(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export async function hashPin(pin: string, saltB64?: string): Promise<{ hash: string; salt: string }> {
  const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16))
  const pinBytes = new TextEncoder().encode(pin)
  const data = new Uint8Array(salt.length + pinBytes.length)
  data.set(salt, 0)
  data.set(pinBytes, salt.length)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return { hash: bufToB64(digest), salt: saltB64 ?? bufToB64(salt) }
}

export async function verifyPin(pin: string, hash: string, salt: string): Promise<boolean> {
  const next = await hashPin(pin, salt)
  return next.hash === hash
}
