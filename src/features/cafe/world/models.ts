import {
  AnimationClip,
  Box3,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Matrix3,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  type AnimationMixer,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { FoodId, Held, LayerId } from '../../../lib/cafe/menu'

/** The baked art: every model shares one vertex-coloured material. See scripts/cafe-art/bake.mjs. */
export class Models {
  private byName = new Map<string, Object3D>()
  private clips = new Map<string, AnimationClip>()
  readonly paint = new MeshLambertMaterial({ vertexColors: true })

  static async load(bytes: ArrayBuffer): Promise<Models> {
    const gltf = await new GLTFLoader().parseAsync(bytes, '')
    const models = new Models()
    for (const holder of gltf.scene.children) {
      // GLTFLoader strips the colon from "model:name".
      models.byName.set(holder.name.replace(/^model:?/, ''), holder)
    }
    for (const clip of gltf.animations) models.clips.set(clip.name, clip)
    return models
  }

  has(name: string): boolean {
    return this.byName.has(name)
  }

  /** A fresh copy, unscaled. */
  raw(name: string): Object3D {
    const source = this.byName.get(name)
    if (!source) throw new Error(`No model called ${name}`)
    const copy = cloneSkinned(source)
    copy.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.material = this.paint
      o.castShadow = true
      o.receiveShadow = true
      o.frustumCulled = false
    })
    return copy
  }

  clip(model: string, name: string): AnimationClip | undefined {
    return this.clips.get(`${model}|${name}`)
  }

  /** A prop scaled to `h` units tall, standing centred on the ground. */
  prop(name: string, h: number): Group {
    return seated(this.raw(name), h)
  }

  /** One slice of a burger, sitting on y=0, with its thickness. */
  layer(id: LayerId): { mesh: Object3D; height: number } {
    const part = id === 'lettuce' ? 'salad' : id
    const burger = this.raw('burger')
    let found: Object3D | undefined
    burger.traverse((o) => {
      if (o.name.replace(/_\d+$/, '') === part) found ??= o
    })
    if (!found) throw new Error(`The burger has no ${part}`)
    found.removeFromParent()
    const box = new Box3().setFromObject(found)
    const group = new Group()
    const mid = box.getCenter(new Vector3())
    found.position.sub(new Vector3(mid.x, box.min.y, mid.z))
    group.add(found)
    return { mesh: group, height: box.max.y - box.min.y }
  }

  burger(layers: readonly LayerId[]): Group {
    const group = new Group()
    let y = 0
    for (const id of layers) {
      const { mesh, height } = this.layer(id)
      mesh.position.y = y
      y += height * STACK_SQUASH
      group.add(mesh)
    }
    return group
  }

  food(item: Held, size = 0.5): Group {
    if (item.food !== 'burger') return this.prop(FOOD_MODEL[item.food], size * FOOD_SIZE[item.food])
    const burger = seated(this.burger(item.layers ?? ['bun-bottom', 'patty', 'cheese', 'lettuce', 'bun-top']), 1)
    // Size burgers by width so a tall one looks taller.
    const box = new Box3().setFromObject(burger)
    burger.scale.setScalar((size * 1.15) / (box.max.x - box.min.x))
    return burger
  }
}

/** Layers press into each other a little, or the stack looks like it is floating. */
export const STACK_SQUASH = 0.82

const FOOD_MODEL: Record<Exclude<FoodId, 'burger'>, string> = {
  juice: 'soda-glass',
  'ice-cream': 'ice-cream',
  donut: 'donut-sprinkles',
  pancakes: 'pancakes',
  chips: 'fries',
}
const FOOD_SIZE: Record<Exclude<FoodId, 'burger'>, number> = { juice: 1.15, 'ice-cream': 1.25, donut: 0.5, pancakes: 0.36, chips: 1.1 }

/** Wrap an object so it stands on y=0, centred, `h` tall. Scale the wrapper freely afterwards. */
export function seated(object: Object3D, h: number): Group {
  const box = new Box3().setFromObject(object)
  const size = box.getSize(new Vector3())
  const mid = box.getCenter(new Vector3())
  const scale = h / (size.y || 1)
  const inner = new Group()
  object.position.x -= mid.x
  object.position.y -= box.min.y
  object.position.z -= mid.z
  inner.add(object)
  inner.scale.setScalar(scale)
  const outer = new Group()
  outer.add(inner)
  return outer
}

/** Walk with the legs, carry with the arms: two clips merged by which bones they move. */
export function carryClip(legs: AnimationClip, arms: AnimationClip): AnimationClip {
  const isArm = (name: string) => /^arm/.test(name)
  return new AnimationClip(`${legs.name}+carry`, legs.duration, [
    ...legs.tracks.filter((t) => !isArm(t.name)),
    ...arms.tracks.filter((t) => isArm(t.name)),
  ])
}

export function playClip(mixer: AnimationMixer, clip: AnimationClip | undefined, fade = 0.15): void {
  if (!clip) return
  const next = mixer.clipAction(clip)
  if (next.isRunning() && next.getEffectiveWeight() > 0.5) return
  mixer.stopAllAction()
  next.reset().fadeIn(fade).play()
}

/**
 * Fuse everything that never moves into one mesh. The room is a couple of hundred small shapes, and
 * an iPad draws one big shape far faster than two hundred little ones.
 */
export function fuse(source: Object3D, paint: MeshLambertMaterial): Mesh {
  const position: number[] = []
  const normal: number[] = []
  const colour: number[] = []
  const p = new Vector3()
  source.updateMatrixWorld(true)
  source.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const geometry = o.geometry as BufferGeometry
    const at = geometry.getAttribute('position')
    const up = geometry.getAttribute('normal')
    const own = geometry.getAttribute('color')
    const flat = (o.material as MeshLambertMaterial).color
    const turn = new Matrix3().getNormalMatrix(o.matrixWorld)
    const count = geometry.index?.count ?? at.count
    for (let n = 0; n < count; n++) {
      const i = geometry.index ? geometry.index.getX(n) : n
      p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld)
      position.push(p.x, p.y, p.z)
      p.fromBufferAttribute(up, i).applyMatrix3(turn).normalize()
      normal.push(p.x, p.y, p.z)
      if (own) colour.push(own.getX(i), own.getY(i), own.getZ(i))
      else colour.push(flat.r, flat.g, flat.b)
    }
    if (o.material !== paint) {
      geometry.dispose()
      ;(o.material as MeshLambertMaterial).dispose()
    }
  })
  const fused = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('color', new Float32BufferAttribute(colour, 3))
  const mesh = new Mesh(fused, paint)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function paintMesh(geometry: BufferGeometry, colour: string, glow = 0): Mesh {
  const material = new MeshLambertMaterial({ color: new Color(colour) })
  if (glow) material.emissive = new Color(colour).multiplyScalar(glow)
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
