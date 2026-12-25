import {
  AmbientLight,
  Box3,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { MC, MC_BLOCKS } from '../../../design-system/tokens'
import { ANIMALS, FOODS, LAYERS, type AnimalId, type FoodId, type Held, type LayerId } from '../../../lib/cafe/menu'
import { findPath, nearestOpen, type Point } from '../../../lib/cafe/path'
import type { CafeWorld } from '../game'
import { Actor } from './actor'
import {
  CHEF_HOME,
  CHEFS,
  DECOR,
  FLOOR,
  GIFT_SPOT,
  PAD_IN,
  PAD_OUT,
  PARTY_SPOTS,
  ROOM,
  SEATS,
  stationSpot,
  STATION_X,
  type ChefId,
} from './layout'
import { carryClip, Models, STACK_SQUASH } from './models'
import { buildBench, buildGift, buildHat, buildHeart, buildPuff, buildRoom, buildSaucer, type Room } from './room'

const PET_SCALE = 0.76
const CHEF_SCALE = 1.6
const CHAIR_Y = 0.34
const TABLE_Y = 0.56
const BENCH = new Vector3(60, 0, 0)
const STACK_SCALE = 3.4

type View = 'cafe' | 'bench'

interface Tween {
  t: number
  ms: number
  step: (k: number) => void
  done: () => void
}

interface Guest {
  actor: Actor
  animal: AnimalId
  food: (Group | null)[]
}

const easeOut = (k: number) => 1 - (1 - k) ** 3
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2)
const bounceIn = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2

export interface StageOptions {
  canvas: HTMLCanvasElement
  models: ArrayBuffer
  calm: boolean
}

/** The 3D cafe. Owns the canvas and everything that moves; knows nothing about the rules. */
export class Stage implements CafeWorld {
  /** Small pictures of the food, animals, burger layers and chefs, for the buttons and bubbles. */
  thumbs: Record<string, string> = {}
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(28, 1, 1, 80)
  private room: Room
  private bench: Group
  private stackGroup = new Group()
  private benchGuest: Actor | null = null
  private benchY = 0
  private chef: Actor | null = null
  private chefId: ChefId = CHEFS[0]
  private hands = new Group()
  private guests: (Guest | null)[] = SEATS.map(() => null)
  private dancers: Actor[] = []
  private cat: Actor
  private catPause = 2
  private decor = new Group()
  private gift: { group: Group; lid: Group } | null = null
  private tweens: Tween[] = []
  private pads: Record<'in' | 'out', Promise<void>> = { in: Promise.resolve(), out: Promise.resolve() }
  private saucers = new Set<Group>()
  private bits = new Set<Object3D>()
  private cooking = new Set<FoodId>()
  private pins = new Map<string, HTMLElement>()
  private view: View = 'cafe'
  private aim = { cafe: { eye: new Vector3(), look: new Vector3() }, bench: { eye: new Vector3(), look: new Vector3() } }
  private look = new Vector3()
  private size = { w: 1, h: 1 }
  private time = 0
  private last = 0
  private frame = 0
  private puffIn = 0
  private observer: ResizeObserver | null = null
  private calm: boolean

  static async create(options: StageOptions): Promise<Stage> {
    return new Stage(options, await Models.load(options.models))
  }

  private constructor(
    private options: StageOptions,
    private models: Models,
  ) {
    this.calm = options.calm
    this.renderer = new WebGLRenderer({ canvas: options.canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFSoftShadowMap
    this.makeThumbs()

    this.scene.add(new HemisphereLight(MC.paperHi, MC_BLOCKS.bedtime, 1.55), new AmbientLight(MC.paperHi, 0.2))
    const sun = new DirectionalLight(MC.paperHi, 1.9)
    sun.position.set(-4, 10, 5)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.normalBias = 0.03
    Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -7, near: 1, far: 24 })
    this.scene.add(sun)

    this.room = buildRoom(models)
    this.scene.add(this.room.group, this.room.space, this.decor)
    this.bench = buildBench(models)
    this.bench.position.copy(BENCH)
    this.stackGroup.position.set(0, 0.12, -0.25)
    this.bench.add(this.stackGroup)
    this.layoutLarder()
    this.bench.visible = false
    this.scene.add(this.bench)

    this.cat = this.makePet('cat', 0.42, 0.9)
    this.cat.place({ x: 2, z: -1 })
    this.scene.add(this.cat.root)
    this.setChef(CHEFS[0])

    this.resize()
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => this.resize())
      this.observer.observe(options.canvas)
    }
    this.snapCamera()
    this.frame = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.observer?.disconnect()
    this.pins.clear()
    this.scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose()
    })
    this.renderer.dispose()
    // iPads allow only a few graphics contexts, so hand this one back now.
    this.renderer.forceContextLoss()
  }

  // ---- frame loop ----

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    // A slow frame plays slower rather than teleporting people across the room.
    const dt = Math.min(0.1, (now - (this.last || now)) / 1000)
    this.last = now
    this.advance(dt)
    this.renderer.render(this.scene, this.camera)
    this.placePins()
  }

  private advance(dt: number): void {
    this.time += dt
    for (const tween of [...this.tweens]) {
      tween.t += dt * 1000
      tween.step(Math.min(1, tween.t / tween.ms))
      if (tween.t < tween.ms) continue
      this.tweens.splice(this.tweens.indexOf(tween), 1)
      tween.done()
    }
    this.chef?.update(dt, this.time)
    this.cat.update(dt, this.time)
    this.benchGuest?.update(dt, this.time)
    for (const guest of this.guests) guest?.actor.update(dt, this.time)
    for (const dancer of this.dancers) dancer.update(dt, this.time)
    this.wanderCat(dt)
    this.moveCamera(dt)
    if (this.calm) return
    this.room.sign.rotation.y += dt * 0.6
    this.room.space.rotation.y = Math.sin(this.time * 0.05) * 0.06
    for (const { id } of FOODS) {
      const good = this.room.goods[id]
      if (this.cooking.has(id)) good.position.x = STATION_X[id] + Math.sin(this.time * 40) * 0.012
      else good.rotation.y = Math.sin(this.time * 0.9 + STATION_X[id]) * 0.35
    }
    this.puffIn -= dt
    if (this.cooking.size && this.puffIn <= 0) {
      this.puffIn = 0.22
      for (const id of this.cooking) this.floatUp(buildPuff(), new Vector3(STATION_X[id], 1.1, -3.25), 0.7)
    }
  }

  private tween(ms: number, step: (k: number) => void): Promise<void> {
    return new Promise((done) => this.tweens.push({ t: 0, ms, step, done }))
  }

  wait(ms: number): Promise<void> {
    return this.tween(ms, () => {})
  }

  // ---- camera ----

  resize(): void {
    const { clientWidth: w, clientHeight: h } = this.options.canvas
    if (!w || !h) return
    this.size = { w, h }
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const tall = w / h < 0.75
    const room = new Box3(new Vector3(ROOM.minX - 0.15, 0, ROOM.minZ), new Vector3(ROOM.maxX + 0.15, 2.3, 5.7))
    this.aim.cafe = this.frameBox(room, tall ? 0.9 : 0.8, 70 / h, 10 / h)
    const table = new Box3(new Vector3(-1.75, 0, -1.3), new Vector3(1.75, 1.9, 3.1)).translate(BENCH)
    this.aim.bench = this.frameBox(table, tall ? 0.62 : 0.5, 120 / h, 20 / h)
    this.snapCamera()
  }

  /** Stand the camera back just far enough to see the whole box, clear of the top bar. */
  private frameBox(box: Box3, pitch: number, top: number, bottom: number): { eye: Vector3; look: Vector3 } {
    const probe = this.camera.clone()
    const back = new Vector3(0, Math.sin(pitch), Math.cos(pitch))
    const up = new Vector3(0, Math.cos(pitch), -Math.sin(pitch))
    const look = box.getCenter(new Vector3())
    const corners: Vector3[] = []
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) corners.push(new Vector3(x, y, z))
    const hi = 1 - top * 2
    const lo = -1 + bottom * 2
    let distance = 20
    for (let i = 0; i < 24; i++) {
      probe.position.copy(look).addScaledVector(back, distance)
      probe.lookAt(look)
      probe.updateMatrixWorld(true)
      let minY = Infinity
      let maxY = -Infinity
      let maxX = 0
      for (const corner of corners) {
        const p = corner.clone().project(probe)
        minY = Math.min(minY, p.y)
        maxY = Math.max(maxY, p.y)
        maxX = Math.max(maxX, Math.abs(p.x))
      }
      const half = distance * Math.tan((probe.fov * Math.PI) / 360)
      look.addScaledVector(up, ((minY + maxY - hi - lo) / 2) * half)
      distance *= 1 + (Math.max(maxX, (maxY - minY) / (hi - lo)) - 1) * 0.7
    }
    return { eye: look.clone().addScaledVector(back, distance), look }
  }

  private snapCamera(): void {
    this.camera.position.copy(this.aim[this.view].eye)
    this.look.copy(this.aim[this.view].look)
    this.camera.lookAt(this.look)
  }

  private moveCamera(dt: number): void {
    const { eye, look } = this.aim[this.view]
    const k = this.calm ? 1 : Math.min(1, dt * 7)
    this.camera.position.lerp(eye, k)
    this.look.lerp(look, k)
    this.camera.lookAt(this.look)
  }

  // ---- pins: page elements that follow things in the room ----

  pin(key: string, element: HTMLElement | null): void {
    if (element) this.pins.set(key, element)
    else this.pins.delete(key)
  }

  private anchor(key: string): Vector3 | null {
    const cut = key.indexOf('-')
    const kind = cut < 0 ? key : key.slice(0, cut)
    const id = key.slice(cut + 1)
    if (kind === 'station') return new Vector3(STATION_X[id as FoodId], 0.95, -3.25)
    if (kind === 'seat') return this.guests[Number(id)]?.actor.head(1.02) ?? null
    if (kind === 'layer') return this.larder(LAYERS.findIndex((l) => l.id === id))?.add(BENCH) ?? null
    if (kind === 'cat') return this.cat.head(0.25)
    if (kind === 'chef') return this.chef?.head(0.6) ?? null
    if (kind === 'gift') return new Vector3(GIFT_SPOT.x, 0.4, GIFT_SPOT.z)
    return null
  }

  private placePins(): void {
    for (const [key, element] of this.pins) {
      const at = this.anchor(key)
      if (!at) {
        element.style.visibility = 'hidden'
        continue
      }
      at.project(this.camera)
      element.style.visibility = 'visible'
      element.style.transform = `translate3d(${((at.x + 1) / 2) * this.size.w}px, ${((1 - at.y) / 2) * this.size.h}px, 0)`
    }
  }

  /** Send the chef to wherever the floor was tapped. */
  tapFloor(clientX: number, clientY: number): void {
    if (this.view !== 'cafe' || !this.chef) return
    const rect = this.options.canvas.getBoundingClientRect()
    const ray = new Raycaster()
    ray.setFromCamera(
      new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2),
      this.camera,
    )
    const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3())
    if (!hit || Math.abs(hit.x) > 3.3 || hit.z < -4.2 || hit.z > 6) return
    void this.send(this.chef, nearestOpen(FLOOR, hit))
  }

  // ---- people ----

  private makePet(animal: AnimalId | 'cat', scale: number, speed: number): Actor {
    const model = this.models.raw(animal)
    const body = new Group()
    body.add(model)
    body.scale.setScalar(scale)
    return new Actor(body, { walk: this.models.clip(animal, 'walk') }, speed, this.calm)
  }

  setChef(id: ChefId): void {
    if (this.chef && id === this.chefId) return
    const at = this.chef?.at ?? CHEF_HOME
    this.chef?.dispose()
    this.chefId = id
    this.chef = this.makeChef(id)
    this.chef.place(at)
    this.scene.add(this.chef.root)
    this.chef.jump()
  }

  private makeChef(id: ChefId): Actor {
    const model = this.models.raw(id)
    const height = new Box3().setFromObject(model).max.y
    const head = model.getObjectByName('head') ?? this.findBone(model, 'head')
    const body = new Group()
    body.add(model)
    if (head) {
      const hat = buildHat()
      model.updateMatrixWorld(true)
      const local = head.worldToLocal(new Vector3(0, height - 0.03, 0))
      hat.position.copy(local)
      hat.scale.setScalar(1.25)
      hat.rotation.x = -0.08
      head.add(hat)
    }
    this.hands = new Group()
    this.hands.position.set(0, 0.36, 0.34)
    body.add(this.hands)
    body.scale.setScalar(CHEF_SCALE)
    const clip = (name: string) => this.models.clip(id, name)
    const walk = clip('walk')
    const idle = clip('idle')
    const arms = clip('holding-both')
    return new Actor(
      body,
      {
        idle,
        walk,
        carry: walk && arms && carryClip(walk, arms),
        carryStill: idle && arms && carryClip(idle, arms),
      },
      3.6,
      this.calm,
    )
  }

  private findBone(model: Object3D, name: string): Object3D | undefined {
    let found: Object3D | undefined
    model.traverse((o) => {
      if (o.name.replace(/_\d+$/, '') === name) found ??= o
    })
    return found
  }

  private send(actor: Actor, to: Point): Promise<boolean> {
    return actor.walk(findPath(FLOOR, actor.at, to))
  }

  async chefToStation(food: FoodId): Promise<boolean> {
    if (!this.chef || !(await this.send(this.chef, stationSpot(food)))) return false
    this.chef.face(Math.PI)
    const good = this.room.goods[food]
    if (!this.calm) void this.tween(260, (k) => good.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.25))
    return true
  }

  async chefToSeat(seat: number): Promise<boolean> {
    const spot = SEATS[seat].serve
    if (!this.chef || !(await this.send(this.chef, spot))) return false
    const { chair } = SEATS[seat]
    this.chef.face(Math.atan2(chair.x - spot.x, chair.z - spot.z))
    return true
  }

  chefHold(held: Held | null): void {
    this.hands.clear()
    if (held) {
      const food = this.models.food(held, 0.3)
      this.hands.add(food)
      if (!this.calm) void this.tween(220, (k) => this.hands.scale.setScalar(bounceIn(k)))
    }
    if (!this.chef) return
    this.chef.carrying = held !== null
    this.chef.settle()
  }

  tickle(who: 'cat' | 'chef'): void {
    if (who === 'cat') {
      this.cat.jump()
      this.hearts(this.cat.head(0.6), 2)
    } else this.chef?.jump()
  }

  private wanderCat(dt: number): void {
    if (this.calm || this.cat.walking) return
    this.catPause -= dt
    if (this.catPause > 0) return
    this.catPause = 2 + Math.random() * 4
    const to = nearestOpen(FLOOR, { x: -2.5 + Math.random() * 5, z: -2 + Math.random() * 5.6 })
    void this.send(this.cat, to)
  }

  // ---- customers ----

  /** One saucer per pad at a time; the next waits its turn. */
  private usePad(pad: 'in' | 'out', job: () => Promise<void>): Promise<void> {
    const mine = this.pads[pad].then(job)
    this.pads[pad] = mine
    return mine
  }

  private async fly(saucer: Group, from: Vector3, to: Vector3, ms: number): Promise<void> {
    if (this.calm) {
      saucer.position.copy(to)
      return this.wait(200)
    }
    const spin = saucer.rotation.y
    return this.tween(ms, (k) => {
      const e = easeInOut(k)
      saucer.position.lerpVectors(from, to, e)
      saucer.position.y += Math.sin(e * Math.PI) * 0.6
      saucer.rotation.y = spin + e * 5
      saucer.rotation.z = Math.sin(k * Math.PI) * 0.25
    })
  }

  private callSaucer(): Group {
    const saucer = buildSaucer()
    this.saucers.add(saucer)
    this.scene.add(saucer)
    return saucer
  }

  private async sendOff(saucer: Group, side: number): Promise<void> {
    const from = saucer.position.clone()
    await this.fly(saucer, from, new Vector3(side * 9, 7, 9), 1100)
    this.saucers.delete(saucer)
    saucer.removeFromParent()
  }

  private async hopTo(actor: Actor, to: Vector3, height: number): Promise<void> {
    const from = actor.root.position.clone()
    await this.tween(380, (k) => {
      actor.root.position.lerpVectors(from, to, easeInOut(k))
      actor.root.position.y += Math.sin(k * Math.PI) * height
    })
  }

  async arrive(seat: number, animal: AnimalId): Promise<void> {
    const actor = this.makePet(animal, PET_SCALE, 2.1)
    actor.root.visible = false
    this.guests[seat] = { actor, animal, food: [] }
    await this.usePad('in', async () => {
      const saucer = this.callSaucer()
      const hover = new Vector3(PAD_IN.x, 0.75, PAD_IN.z)
      await this.fly(saucer, new Vector3(-9, 7, 9), hover, 1200)
      actor.place(PAD_IN, 0.6)
      this.scene.add(actor.root)
      actor.root.visible = true
      const scale = actor.root.scale
      void this.sendOff(saucer, -1)
      await this.tween(350, (k) => {
        scale.setScalar(Math.max(0.01, easeOut(k)))
        actor.root.position.y = 0.6 * (1 - k * k)
      })
    })
    const { step, chair } = SEATS[seat]
    await this.send(actor, step)
    await this.hopTo(actor, new Vector3(chair.x, CHAIR_Y, chair.z), 0.4)
    actor.face(0)
  }

  putOnTable(seat: number, index: number, held: Held): void {
    const guest = this.guests[seat]
    if (!guest) return
    const { table } = SEATS[seat]
    const food = this.models.food(held, 0.36)
    food.position.set(table.x + (index ? 0.26 : -0.22), TABLE_Y, table.z - 0.02)
    this.scene.add(food)
    guest.food[index] = food
    if (!this.calm) void this.tween(260, (k) => food.position.setY(TABLE_Y + (1 - easeOut(k)) * 0.5))
  }

  async eat(seat: number): Promise<void> {
    const guest = this.guests[seat]
    if (!guest) return
    await this.wait(350)
    for (let bite = 1; bite <= 4; bite++) {
      guest.actor.jump()
      await this.wait(430)
      for (const food of guest.food) {
        if (!food) continue
        food.scale.multiplyScalar(0.72)
        if (!this.calm) this.crumbs(food.position)
      }
      await this.wait(170)
    }
    for (const food of guest.food) food?.removeFromParent()
    guest.food = []
    this.hearts(guest.actor.head(1.2), 5)
  }

  react(seat: number, mood: 'happy' | 'no' | 'hello'): void {
    const guest = this.guests[seat]
    if (!guest) return
    if (mood === 'no') guest.actor.sayNo()
    else guest.actor.jump()
    if (mood === 'happy') this.hearts(guest.actor.head(1.2), 3)
  }

  async leave(seat: number): Promise<void> {
    const guest = this.guests[seat]
    if (!guest) return
    const { actor } = guest
    const { step } = SEATS[seat]
    await this.wait(500)
    await this.hopTo(actor, new Vector3(step.x, 0, step.z), 0.4)
    await this.send(actor, PAD_OUT)
    await this.usePad('out', async () => {
      const saucer = this.callSaucer()
      const hover = new Vector3(PAD_OUT.x, 1.5, PAD_OUT.z)
      await this.fly(saucer, new Vector3(9, 7, 9), hover, 1000)
      await this.tween(350, (k) => {
        actor.root.position.y = k * 1.1
        actor.root.scale.setScalar(Math.max(0.01, 1 - k))
      })
      void this.sendOff(saucer, 1)
    })
    actor.dispose()
    if (this.guests[seat] === guest) this.guests[seat] = null
  }

  // ---- little effects ----

  private floatUp(bit: Object3D, from: Vector3, height: number): void {
    bit.position.copy(from)
    this.bits.add(bit)
    this.scene.add(bit)
    const drift = (Math.random() - 0.5) * 0.5
    void this.tween(1100, (k) => {
      bit.position.set(from.x + drift * k, from.y + height * easeOut(k), from.z)
      bit.scale.setScalar(Math.max(0.01, k < 0.2 ? k * 5 : 1.25 * (1 - k)))
    }).then(() => {
      this.bits.delete(bit)
      bit.removeFromParent()
    })
  }

  private hearts(at: Vector3, count: number): void {
    if (this.calm) return
    for (let i = 0; i < count; i++) {
      const heart = buildHeart()
      void this.wait(i * 110).then(() => {
        this.floatUp(heart, at.clone().add(new Vector3((Math.random() - 0.5) * 0.7, 0, 0.3)), 0.9)
      })
    }
  }

  private crumbs(at: Vector3): void {
    for (let i = 0; i < 3; i++) {
      const crumb = buildPuff()
      crumb.scale.setScalar(0.3)
      this.floatUp(crumb, at.clone().add(new Vector3((Math.random() - 0.5) * 0.3, 0.1, 0.1)), 0.25)
    }
  }

  // ---- kitchen ----

  cook(food: FoodId, state: 'idle' | 'cooking' | 'ready'): void {
    const good = this.room.goods[food]
    if (state === 'cooking') this.cooking.add(food)
    else this.cooking.delete(food)
    good.position.x = STATION_X[food]
    if (state === 'ready' && !this.calm) {
      void this.tween(500, (k) => {
        good.position.y = 0.74 + Math.sin(k * Math.PI) * 0.45
        good.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.3)
      })
    }
  }

  // ---- the burger bench ----

  private larder(i: number): Vector3 | null {
    if (i < 0) return null
    return new Vector3(((i % 3) - 1) * 1.15, 0.15, i < 3 ? 1.2 : 2.5)
  }

  private layoutLarder(): void {
    LAYERS.forEach(({ id }, i) => {
      const spot = this.larder(i)
      if (!spot) return
      const plate = this.models.prop('plate', 0.09)
      plate.position.set(spot.x, 0, spot.z)
      const { mesh } = this.models.layer(id)
      mesh.scale.setScalar(1.9)
      mesh.position.set(spot.x, 0.07, spot.z)
      this.bench.add(plate, mesh)
    })
  }

  openBench(animal: AnimalId): void {
    this.view = 'bench'
    this.bench.visible = true
    this.stackGroup.clear()
    this.benchY = 0
    this.benchGuest?.dispose()
    this.benchGuest = this.makePet(animal, 1.05, 1)
    this.benchGuest.place({ x: 0, z: -2 }, 0)
    this.bench.add(this.benchGuest.root)
    // It is far from the room: jump there, then ease the last step in.
    this.snapCamera()
    if (!this.calm) this.camera.position.add(new Vector3(0, 1.2, 1.6))
  }

  stack(layers: readonly LayerId[], added: LayerId): void {
    this.stackGroup.clear()
    this.benchY = 0
    for (const id of layers) {
      const { mesh, height } = this.models.layer(id)
      const y = this.benchY
      mesh.scale.setScalar(STACK_SCALE)
      mesh.position.y = y
      this.benchY += height * STACK_SCALE * STACK_SQUASH
      this.stackGroup.add(mesh)
      if (id !== added || this.calm) continue
      void this.tween(420, (k) => {
        const land = Math.min(1, k / 0.45)
        mesh.position.y = y + (1 - land * land) * 1.6
        const squash = k < 0.45 ? 1 : 1 - Math.sin(((k - 0.45) / 0.55) * Math.PI) * 0.35
        mesh.scale.set(STACK_SCALE * (2 - squash), STACK_SCALE * squash, STACK_SCALE * (2 - squash))
        if (k === 1) mesh.scale.setScalar(STACK_SCALE)
      })
    }
    // They peek over the top as the burger grows.
    if (this.benchGuest) this.benchGuest.root.position.y = this.benchY * 0.75
    this.benchGuest?.jump()
  }

  closeBench(): void {
    this.view = 'cafe'
    this.bench.visible = false
    this.benchGuest?.dispose()
    this.benchGuest = null
    this.snapCamera()
  }

  // ---- home, party and presents ----

  setDecor(count: number): void {
    this.decor.clear()
    DECOR.slice(0, count).forEach((_, i) => this.addDecor(i))
  }

  private addDecor(i: number): Group {
    const { model, x, y = 0, z, h, turn = 0 } = DECOR[i]
    const item = this.models.prop(model, h)
    item.position.set(x, y, z)
    item.rotation.y = turn
    this.decor.add(item)
    return item
  }

  party(animals: readonly AnimalId[]): void {
    this.clearPeople()
    animals.forEach((animal, i) => {
      const dancer = this.makePet(animal, PET_SCALE, 2)
      dancer.place(PARTY_SPOTS[i])
      this.scene.add(dancer.root)
      this.dancers.push(dancer)
      if (!this.calm) void this.dance(dancer, i * 160)
    })
    if (!this.chef) return
    void this.send(this.chef, { x: 0, z: -0.7 }).then((ok) => {
      if (ok) this.chef?.face(0)
    })
  }

  private async dance(dancer: Actor, delay: number): Promise<void> {
    await this.wait(delay)
    while (this.dancers.includes(dancer)) {
      dancer.jump()
      dancer.face((Math.random() - 0.5) * 1.6)
      await this.wait(640)
    }
  }

  showGift(): void {
    this.gift?.group.removeFromParent()
    this.gift = buildGift()
    const { group } = this.gift
    group.position.set(GIFT_SPOT.x, 0, GIFT_SPOT.z)
    this.scene.add(group)
    if (!this.calm) void this.tween(500, (k) => group.scale.setScalar(Math.max(0.01, bounceIn(k))))
  }

  /** Open the present: the new thing pops out and flies to its place in the cafe. */
  async openGift(index: number): Promise<void> {
    const gift = this.gift
    if (!gift || !DECOR[index]) return
    this.gift = null
    const item = this.addDecor(index)
    const home = item.position.clone()
    const start = new Vector3(GIFT_SPOT.x, 0.5, GIFT_SPOT.z)
    const peak = new Vector3(GIFT_SPOT.x, 1.9, GIFT_SPOT.z)
    if (!this.calm) {
      item.scale.setScalar(0.01)
      await this.tween(700, (k) => {
        gift.lid.position.set(k * 1.1, 0.6 + Math.sin(k * Math.PI * 0.8) * 1.2, 0)
        gift.lid.rotation.z = -k * 2.4
        item.position.lerpVectors(start, peak, easeOut(k))
        item.scale.setScalar(Math.max(0.01, easeOut(k) * 1.3))
        item.rotation.y = k * Math.PI * 2
      })
      this.hearts(peak, 5)
      await this.wait(500)
      await this.tween(800, (k) => {
        item.position.lerpVectors(peak, home, easeInOut(k))
        item.position.y += Math.sin(k * Math.PI) * 0.8
        item.scale.setScalar(1.3 - 0.3 * k)
      })
    }
    item.rotation.y = DECOR[index].turn ?? 0
    gift.group.removeFromParent()
  }

  private clearPeople(): void {
    for (const guest of this.guests) {
      guest?.actor.dispose()
      guest?.food.forEach((f) => f?.removeFromParent())
    }
    this.guests = SEATS.map(() => null)
    this.dancers.forEach((d) => d.dispose())
    this.dancers = []
    this.saucers.forEach((s) => s.removeFromParent())
    this.saucers.clear()
  }

  reset(): void {
    this.tweens = []
    this.pads = { in: Promise.resolve(), out: Promise.resolve() }
    this.clearPeople()
    this.bits.forEach((b) => b.removeFromParent())
    this.bits.clear()
    this.gift?.group.removeFromParent()
    this.gift = null
    this.cooking.clear()
    for (const { id } of FOODS) {
      this.room.goods[id].scale.setScalar(1)
      this.room.goods[id].position.set(STATION_X[id], 0.74, -3.27)
    }
    if (this.view === 'bench') this.closeBench()
    this.hands.scale.setScalar(1)
    this.chefHold(null)
    this.chef?.place(CHEF_HOME)
  }

  // ---- pictures for the buttons ----

  private makeThumbs(): void {
    const scene = new Scene()
    scene.add(new HemisphereLight(MC.paperHi, MC_BLOCKS.bedtime, 2.4))
    const lamp = new DirectionalLight(MC.paperHi, 2.4)
    lamp.position.set(-2, 4, 5)
    scene.add(lamp)
    const camera = new PerspectiveCamera(20, 1, 0.1, 50)
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(144, 144, false)
    const snap = (key: string, object: Object3D, turn: number, lift: number) => {
      object.rotation.y = turn
      scene.add(object)
      const box = new Box3().setFromObject(object)
      const mid = box.getCenter(new Vector3())
      const size = box.getSize(new Vector3())
      const radius = Math.max(size.x, size.y, size.z) * 0.58
      camera.position.copy(mid).add(new Vector3(0, lift, 1).normalize().multiplyScalar(radius * 5.2))
      camera.lookAt(mid)
      this.renderer.render(scene, camera)
      this.thumbs[key] = this.options.canvas.toDataURL('image/png')
      object.removeFromParent()
    }
    for (const { id } of FOODS) snap(id, this.models.food({ food: id }, 1), id === 'donut' ? 0 : 0.4, id === 'donut' ? 1.6 : 0.45)
    for (const { id } of LAYERS) snap(id, this.models.layer(id).mesh, 0.3, 0.42)
    for (const id of ANIMALS) snap(id, this.models.raw(id), 0.35, 0.25)
    for (const id of CHEFS) snap(id, this.models.raw(id), 0.25, 0.2)
  }
}
