/** Finds a way across the cafe floor. Pure: a grid of open cells and an A* walk over it. */

export interface Point {
  x: number
  z: number
}

export interface Obstacle extends Point {
  /** Half width and half depth. */
  hx: number
  hz: number
}

export interface Floor {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  obstacles: readonly Obstacle[]
}

const CELL = 0.25

export function isOpen(floor: Floor, p: Point): boolean {
  if (p.x < floor.minX || p.x > floor.maxX || p.z < floor.minZ || p.z > floor.maxZ) return false
  return !floor.obstacles.some((o) => Math.abs(p.x - o.x) < o.hx && Math.abs(p.z - o.z) < o.hz)
}

function clearLine(floor: Floor, a: Point, b: Point): boolean {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (!isOpen(floor, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false
  }
  return true
}

/** The open cell centre nearest to `p`. */
export function nearestOpen(floor: Floor, p: Point): Point {
  if (isOpen(floor, p)) return p
  let best = p
  let bestD = Infinity
  for (let x = floor.minX; x <= floor.maxX + 1e-6; x += CELL) {
    for (let z = floor.minZ; z <= floor.maxZ + 1e-6; z += CELL) {
      const d = Math.hypot(x - p.x, z - p.z)
      if (d < bestD && isOpen(floor, { x, z })) {
        bestD = d
        best = { x, z }
      }
    }
  }
  return best
}

/** Waypoints from `from` to `to`, ending exactly on `to`. Goes straight there if nothing connects them. */
export function findPath(floor: Floor, from: Point, to: Point): Point[] {
  if (clearLine(floor, from, to)) return [to]
  const cols = Math.round((floor.maxX - floor.minX) / CELL) + 1
  const rows = Math.round((floor.maxZ - floor.minZ) / CELL) + 1
  const at = (i: number): Point => ({ x: floor.minX + (i % cols) * CELL, z: floor.minZ + Math.floor(i / cols) * CELL })
  const cellOf = (p: Point): number => {
    const open = nearestOpen(floor, p)
    const c = Math.min(cols - 1, Math.max(0, Math.round((open.x - floor.minX) / CELL)))
    const r = Math.min(rows - 1, Math.max(0, Math.round((open.z - floor.minZ) / CELL)))
    return r * cols + c
  }
  const start = cellOf(from)
  const goal = cellOf(to)
  const cost = new Map<number, number>([[start, 0]])
  const cameFrom = new Map<number, number>()
  const open = new Set<number>([start])
  const goalP = at(goal)
  const guess = (i: number) => Math.hypot(at(i).x - goalP.x, at(i).z - goalP.z)
  while (open.size) {
    let current = -1
    let best = Infinity
    for (const i of open) {
      const f = (cost.get(i) ?? 0) + guess(i)
      if (f < best) {
        best = f
        current = i
      }
    }
    if (current === goal) break
    open.delete(current)
    const c = current % cols
    const r = Math.floor(current / cols)
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue
        if (c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue
        const next = (r + dr) * cols + c + dc
        if (next !== goal && !isOpen(floor, at(next))) continue
        // No cutting a corner diagonally: that clips the table.
        if (dc && dr && (!isOpen(floor, at(r * cols + c + dc)) || !isOpen(floor, at((r + dr) * cols + c)))) continue
        const g = (cost.get(current) ?? 0) + Math.hypot(dc, dr) * CELL
        if (g < (cost.get(next) ?? Infinity) - 1e-9) {
          cost.set(next, g)
          cameFrom.set(next, current)
          open.add(next)
        }
      }
    }
  }
  if (!cameFrom.has(goal)) return [to]
  const cells: Point[] = [to]
  for (let i: number | undefined = goal; i !== undefined; i = cameFrom.get(i)) cells.unshift(at(i))
  // Pull the string tight so characters walk in lines, not along a grid.
  const path: Point[] = []
  let here = from
  let i = 0
  while (i < cells.length) {
    let far = i
    for (let j = cells.length - 1; j > i; j--) {
      if (clearLine(floor, here, cells[j])) {
        far = j
        break
      }
    }
    path.push(cells[far])
    here = cells[far]
    i = far + 1
  }
  return path
}
