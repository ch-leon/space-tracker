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
 * Avalanche finalizer (murmur3 fmix32). hashStr is linear (imul 31), so hashes of
 * near-identical strings — e.g. sequential "star-0…star-9" keys — are themselves
 * sequential and cluster badly when split into fields. Run them through this when
 * you need well-dispersed values, still fully deterministic.
 */
export function mixHash(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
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
