import {
  BoxGeometry,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  PointsMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { MC, MC_BLOCKS } from '../../../design-system/tokens'
import { FOODS, type FoodId } from '../../../lib/cafe/menu'
import { COUNTER_Z, PAD_IN, PAD_OUT, ROOM, SEATS, STATION_X } from './layout'
import { fuse, paintMesh, seated, type Models } from './models'

const WIDTH = ROOM.maxX - ROOM.minX
const DEPTH = ROOM.maxZ - ROOM.minZ
const WALL = 2.2

function box(w: number, h: number, d: number, colour: string, x: number, y: number, z: number, glow = 0): Mesh {
  const mesh = paintMesh(new BoxGeometry(w, h, d), colour, glow)
  mesh.position.set(x, y + h / 2, z)
  return mesh
}

/** Stretch a kitchen unit to fill its slot in the counter. */
function unit(models: Models, name: string, w: number, h: number, d: number): Group {
  const flat = seated(models.raw(name), 1)
  const holder = new Group()
  holder.add(flat)
  const probe = seated(models.raw(name), 1)
  probe.updateMatrixWorld(true)
  let sx = 1
  let sz = 1
  probe.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.computeBoundingBox()
    const b = o.geometry.boundingBox?.clone().applyMatrix4(o.matrixWorld)
    if (!b) return
    sx = b.max.x - b.min.x
    sz = b.max.z - b.min.z
  })
  holder.scale.set(w / sx, h, d / sz)
  return holder
}

export interface Room {
  group: Group
  /** The food standing on each station, for bouncing and swapping. */
  goods: Record<FoodId, Group>
  /** Turns slowly above the kitchen. */
  sign: Group
  space: Group
}

export function buildRoom(models: Models): Room {
  const room = new Group()
  /** Never moves: fused into one mesh at the end. */
  const group = new Group()
  /** Glows, so it keeps its own material. */
  const lit = new Group()

  // The cafe floats in space, so the floor is the top of a chunky platform.
  group.add(box(WIDTH + 0.5, 0.6, DEPTH + 0.5, MC.night, 0, -0.62, 0))
  group.add(box(WIDTH + 0.62, 0.12, DEPTH + 0.62, MC.gold, 0, -0.3, 0))
  for (let x = 0; x < WIDTH; x++) {
    for (let z = 0; z < DEPTH; z++) {
      const tile = box(1, 0.04, 1, (x + z) % 2 ? MC.warm : MC.paperHi, ROOM.minX + x + 0.5, -0.04, ROOM.minZ + z + 0.5)
      tile.castShadow = false
      group.add(tile)
    }
  }

  // Back wall with three windows onto space.
  const back = ROOM.minZ - 0.1
  group.add(box(WIDTH + 0.4, WALL, 0.2, MC_BLOCKS.afternoon, 0, 0, back))
  group.add(box(WIDTH + 0.5, 0.12, 0.34, MC.night, 0, WALL, back))
  for (const x of [-2, 0, 2]) {
    group.add(box(1.5, 0.72, 0.06, MC.paperHi, x, 1.12, back + 0.1))
    lit.add(box(1.36, 0.58, 0.08, MC.night, x, 1.19, back + 0.1, 0.4))
    const planet = paintMesh(new SphereGeometry(0.15, 16, 12), x ? MC.gold : MC_BLOCKS.bedtime, 0.4)
    planet.scale.z = 0.2
    planet.position.set(x + (x ? 0.32 : -0.3), 1.52, back + 0.16)
    lit.add(planet)
    for (let i = 0; i < 6; i++) {
      const s = 0.025
      lit.add(box(s, s, s, MC.paperHi, x - 0.55 + ((i * 7) % 11) / 10, 1.28 + ((i * 5) % 7) / 16, back + 0.15, 0.9))
    }
  }
  // Low side walls keep the view open. A striped trim makes it a diner rather than a box.
  for (const side of [-1, 1]) {
    const x = side * (ROOM.maxX + 0.1)
    group.add(box(0.2, 0.5, DEPTH + 0.2, MC_BLOCKS.afternoon, x, 0, 0))
    group.add(box(0.28, 0.08, DEPTH + 0.28, MC.night, x, 0.5, 0))
    group.add(box(1.0, 0.5, 0.2, MC_BLOCKS.afternoon, side * 2.65, 0, ROOM.maxZ + 0.02))
  }

  // Kitchen: one unit per food, with the food standing on it at a size a small finger can hit.
  const goods = {} as Record<FoodId, Group>
  const units: Record<FoodId, string> = {
    juice: 'kitchenCabinetDrawer',
    'ice-cream': 'kitchenCabinet',
    donut: 'kitchenCabinetDrawer',
    burger: 'kitchenCabinet',
    pancakes: 'kitchenStove',
    chips: 'kitchenStove',
  }
  for (const { id } of FOODS) {
    const x = STATION_X[id]
    const base = unit(models, units[id], 0.99, 0.72, 0.95)
    base.position.set(x, 0, COUNTER_Z)
    group.add(base)
    const good = new Group()
    good.position.set(x, 0.74, COUNTER_Z + 0.08)
    good.add(models.food({ food: id }, id === 'burger' ? 0.62 : 0.6))
    room.add(good)
    goods[id] = good
    if (units[id] === 'kitchenStove') {
      const pan = models.prop(id === 'chips' ? 'pot' : 'frying-pan', id === 'chips' ? 0.3 : 0.13)
      pan.position.set(x, 0.73, COUNTER_Z + 0.08)
      group.add(pan)
    } else {
      const plate = models.prop('plate', 0.07)
      plate.position.set(x, 0.72, COUNTER_Z + 0.08)
      group.add(plate)
    }
  }
  // A striped awning over the kitchen.
  for (let i = 0; i < WIDTH * 2; i++) {
    const slat = box(0.5, 0.07, 0.42, i % 2 ? MC.paperHi : MC_BLOCKS.bedtime, ROOM.minX + 0.25 + i * 0.5, 2.0, ROOM.minZ + 0.2)
    slat.rotation.x = 0.42
    group.add(slat)
  }

  const sign = new Group()
  const big = models.food({ food: 'burger' }, 1.0)
  sign.add(big)
  sign.position.set(0, 2.36, ROOM.minZ)
  room.add(sign)

  // Tables and chairs.
  SEATS.forEach((s, i) => {
    const colour = [MC_BLOCKS.bedtime, MC_BLOCKS.afternoon, MC.core][i % 3]
    for (const [r, y, c] of [
      [1.02, 0.012, MC.paperHi],
      [0.94, 0.02, colour],
      [0.6, 0.026, MC.paperHi],
      [0.52, 0.032, colour],
    ] as const) {
      const rug = paintMesh(new CylinderGeometry(r, r, 0.01, 36), c)
      rug.castShadow = false
      rug.position.set(s.table.x, y, s.table.z - 0.2)
      group.add(rug)
    }
    const table = models.prop('tableRound', 0.55)
    table.position.set(s.table.x, 0, s.table.z)
    group.add(table)
    const chair = models.prop('chairCushion', 1.0)
    chair.position.set(s.chair.x, 0, s.chair.z - 0.1)
    group.add(chair)
  })

  // Always-there plants, so the first visit already feels lived in.
  for (const [name, x, y, z, h, turn] of [
    ['plantSmall1', -3.1, 0.58, 1.5, 0.35, 0],
    ['plantSmall2', 3.1, 0.58, 0.2, 0.35, 0],
    ['plantSmall3', 3.1, 0.58, 2.6, 0.35, 0],
    ['loungeSofa', -2.62, 0, -1.0, 0.72, Math.PI / 2],
    ['bookcaseOpenLow', 2.72, 0, -1.1, 0.7, -Math.PI / 2],
    ['kitchenCoffeeMachine', 2.7, 0.7, -0.85, 0.42, -Math.PI / 2],
  ] as const) {
    const item = models.prop(name, h)
    item.position.set(x, y, z)
    item.rotation.y = turn
    group.add(item)
  }

  // A string of lights along each side.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const bulb = paintMesh(new SphereGeometry(0.06, 10, 8), [MC.gold, MC.core, MC_BLOCKS.bedtime][i % 3], 0.8)
      bulb.castShadow = false
      bulb.position.set(side * (ROOM.maxX + 0.27), 0.36, ROOM.minZ + 0.5 + i * 0.72)
      lit.add(bulb)
      const inner = bulb.clone()
      inner.position.x = side * (ROOM.maxX - 0.02)
      lit.add(inner)
    }
  }

  // Landing pads.
  for (const [pad, colour] of [
    [PAD_IN, MC.core],
    [PAD_OUT, MC.gold],
  ] as const) {
    const disc = paintMesh(new CylinderGeometry(0.85, 0.7, 0.4, 24), MC.night)
    disc.position.set(pad.x, -0.21, pad.z)
    const ring = paintMesh(new TorusGeometry(0.62, 0.05, 8, 32), colour, 0.7)
    ring.rotation.x = Math.PI / 2
    ring.position.set(pad.x, 0, pad.z)
    group.add(disc)
    lit.add(ring)
  }
  room.add(fuse(group, models.paint), lit)
  return { group: room, goods, sign, space: buildSpace() }
}

function buildSpace(): Group {
  const space = new Group()
  const spots: number[] = []
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 260; i++) spots.push((rand() - 0.5) * 46, -7 - rand() * 3, (rand() - 0.5) * 46)
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(spots, 3))
  space.add(new Points(geometry, new PointsMaterial({ color: new Color(MC.paperHi), size: 0.13, transparent: true, opacity: 0.85 })))
  for (const [x, z, r, colour, ringed] of [
    [-7.4, -1.5, 1.3, MC_BLOCKS.bedtime, true],
    [7.2, 2.6, 0.9, MC_BLOCKS.afternoon, false],
    [6.2, -6, 1.6, MC.gold, false],
    [-6, 7, 0.7, MC.core, false],
  ] as const) {
    const planet = paintMesh(new SphereGeometry(r, 28, 20), colour, 0.12)
    planet.castShadow = false
    planet.receiveShadow = false
    planet.position.set(x, -4, z)
    if (ringed) {
      const ring = paintMesh(new RingGeometry(r * 1.35, r * 1.8, 40), MC.gold, 0.3)
      ring.material = Object.assign(ring.material, { side: 2 })
      ring.castShadow = false
      ring.rotation.set(-1.1, 0.35, 0)
      planet.add(ring)
    }
    space.add(planet)
  }
  return space
}

/** The little ship customers come and go in. */
export function buildSaucer(): Group {
  const saucer = new Group()
  const hull = paintMesh(new SphereGeometry(0.75, 28, 16), MC_BLOCKS.bedtime)
  hull.scale.y = 0.28
  const rim = paintMesh(new TorusGeometry(0.72, 0.09, 10, 32), MC.gold, 0.2)
  rim.rotation.x = Math.PI / 2
  const dome = paintMesh(new SphereGeometry(0.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), MC.core, 0.4)
  dome.position.y = 0.12
  Object.assign(dome.material, { transparent: true, opacity: 0.6 })
  saucer.add(hull, rim, dome)
  for (let i = 0; i < 8; i++) {
    const lamp = paintMesh(new SphereGeometry(0.06, 8, 6), MC.paperHi, 0.9)
    const a = (i / 8) * Math.PI * 2
    lamp.position.set(Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6)
    saucer.add(lamp)
  }
  return saucer
}

/** A puffy chef's hat, made here because the pack has none. */
export function buildHat(): Group {
  const hat = new Group()
  const band = paintMesh(new CylinderGeometry(0.15, 0.14, 0.12, 16), MC.paperHi, 0.25)
  band.position.y = 0.05
  hat.add(band)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const puff = paintMesh(new SphereGeometry(0.095, 12, 10), MC.paperHi, 0.25)
    puff.position.set(Math.cos(a) * 0.1, 0.16, Math.sin(a) * 0.1)
    hat.add(puff)
  }
  const top = paintMesh(new SphereGeometry(0.12, 12, 10), MC.paperHi, 0.25)
  top.position.y = 0.2
  hat.add(top)
  return hat
}

export function buildGift(): { group: Group; lid: Group } {
  const group = new Group()
  group.add(box(0.8, 0.6, 0.8, MC_BLOCKS.bedtime, 0, 0, 0))
  group.add(box(0.16, 0.61, 0.82, MC.gold, 0, 0, 0))
  const lid = new Group()
  lid.position.y = 0.6
  lid.add(box(0.9, 0.18, 0.9, MC_BLOCKS.bedtime, 0, 0, 0), box(0.18, 0.19, 0.92, MC.gold, 0, 0, 0))
  for (const side of [-1, 1]) {
    const bow = paintMesh(new TorusGeometry(0.13, 0.05, 8, 16), MC.gold)
    bow.position.set(side * 0.13, 0.3, 0)
    lid.add(bow)
  }
  group.add(lid)
  return { group, lid }
}

export function buildHeart(): Group {
  const heart = new Group()
  for (const side of [-1, 1]) {
    const half = paintMesh(new CapsuleGeometry(0.055, 0.09, 6, 10), MC_BLOCKS.bedtime, 0.5)
    half.castShadow = false
    half.position.x = side * 0.035
    half.rotation.z = side * 0.75
    heart.add(half)
  }
  return heart
}

export function buildPuff(): Mesh {
  const puff = paintMesh(new SphereGeometry(0.09, 10, 8), MC.paperHi, 0.5)
  puff.castShadow = false
  Object.assign(puff.material, { transparent: true, opacity: 0.75 })
  return puff
}

/** The bench the burger is built on: its own little set, far from the room. */
export function buildBench(models: Models): Group {
  const bench = new Group()
  bench.add(box(9, 0.4, 5.4, MC_BLOCKS.morning, 0, -0.4, 1.25))
  bench.add(box(9.1, 0.12, 5.5, MC.gold, 0, -0.5, 1.25))
  bench.add(box(16, 9, 0.2, MC_BLOCKS.afternoon, 0, -3, -4))
  for (let i = -8; i <= 8; i++) if (i % 2) bench.add(box(1, 9, 0.05, MC.paperHi, i, -3, -3.88))
  const board = models.prop('cutting-board', 0.09)
  board.scale.multiplyScalar(1.5)
  board.position.set(0, 0, -0.25)
  bench.add(board)
  return bench
}

