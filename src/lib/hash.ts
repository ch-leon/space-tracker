// Deterministic hashing for per-item "chaos" rotation. Using a stable hash of an
// item's id (never Math.random) means rotation is fixed across re-renders — no jitter.

/** FNV-ish 32-bit string hash, returned as an unsigned integer. */
export function hashStr(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  }
  return h >>> 0
}

/**
 * Deterministic rotation in degrees for an item, within ±maxDeg.
 * @param id    stable identifier (activity id, child id, …)
 * @param maxDeg maximum absolute rotation (default 3°)
 * @param chaos  global multiplier (default 1)
 */
export function rotationFor(id: string, maxDeg = 3, chaos = 1): number {
  const unit = (hashStr(id) % 1000) / 1000 // 0..1, stable
  const deg = (unit * 2 - 1) * maxDeg * chaos
  return deg === 0 ? 0 : deg // normalise -0 → 0
}
