/** Stable unique id. Prefer crypto.randomUUID; fall back for older runtimes. */
export function newId(prefix = ''): string {
  const uuid =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`
  return prefix ? `${prefix}_${uuid}` : uuid
}
