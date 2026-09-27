/**
 * Stable unique id. Bare UUID so rows fit Postgres `uuid` columns (BAK-340+).
 * `prefix` is ignored (kept so call sites stay readable).
 */
export function newId(prefix = ''): string {
  void prefix
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  // Non-crypto fallback still UUID-shaped for tests in odd runtimes.
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  const bytes = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const h = bytes.map(hex).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
