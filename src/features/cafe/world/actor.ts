import { AnimationClip, AnimationMixer, Group, Vector3, type Object3D } from 'three'
import type { Point } from '../../../lib/cafe/path'
import { playClip } from './models'

export interface Moves {
  idle?: AnimationClip
  walk?: AnimationClip
  carry?: AnimationClip
  carryStill?: AnimationClip
  reach?: AnimationClip
}

/** Anyone who walks about: the chef, the customers and the cafe cat. */
export class Actor {
  /** Position and heading. */
  readonly root = new Group()
  /** Hops, squashes and nods happen here, so they never fight the walking. */
  readonly body = new Group()
  carrying = false
  private mixer: AnimationMixer
  private path: Point[] = []
  private arrived: ((ok: boolean) => void) | null = null
  private heading: number | null = null
  private hop = 0
  private shake = 0

  constructor(
    model: Object3D,
    private moves: Moves,
    private speed: number,
    private calm: boolean,
  ) {
    this.body.add(model)
    this.root.add(this.body)
    this.mixer = new AnimationMixer(model)
    this.settle()
  }

  get walking(): boolean {
    return this.path.length > 0
  }

  get at(): Point {
    return { x: this.root.position.x, z: this.root.position.z }
  }

  place(p: Point, y = 0, heading = 0): void {
    this.halt()
    this.root.position.set(p.x, y, p.z)
    this.root.rotation.y = heading
    this.heading = null
  }

  /** Walk a route. Resolves false if a new walk starts first. */
  walk(path: Point[]): Promise<boolean> {
    this.halt()
    this.path = path
    this.settle()
    return new Promise((resolve) => (this.arrived = resolve))
  }

  halt(): void {
    this.path = []
    const done = this.arrived
    this.arrived = null
    done?.(false)
  }

  face(heading: number): void {
    this.heading = heading
  }

  jump(): void {
    if (!this.hop) this.hop = 0.001
  }

  sayNo(): void {
    this.shake = 0.6
  }

  /** Pick the clip that fits what the actor is doing. */
  settle(): void {
    const { idle, walk, carry, carryStill } = this.moves
    const clip = this.walking ? (this.carrying ? (carry ?? walk) : walk) : this.carrying ? (carryStill ?? idle) : idle
    if (clip) playClip(this.mixer, clip)
    else this.mixer.stopAllAction()
  }

  update(dt: number, time: number): void {
    const target = this.path[0]
    if (target) {
      const dx = target.x - this.root.position.x
      const dz = target.z - this.root.position.z
      const left = Math.hypot(dx, dz)
      const step = this.speed * dt
      if (left <= step) {
        this.root.position.x = target.x
        this.root.position.z = target.z
        this.path.shift()
        if (!this.path.length) {
          const done = this.arrived
          this.arrived = null
          this.settle()
          done?.(true)
        }
      } else {
        this.root.position.x += (dx / left) * step
        this.root.position.z += (dz / left) * step
        this.heading = Math.atan2(dx, dz)
      }
    }
    if (this.heading !== null) {
      let turn = (this.heading - this.root.rotation.y) % (Math.PI * 2)
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      this.root.rotation.y += turn * Math.min(1, dt * 12)
    }
    this.mixer.update(dt)

    let y = 0
    let squash = 1
    if (this.hop) {
      this.hop += dt * 2.4
      if (this.hop >= 1) this.hop = 0
      else {
        y = Math.sin(this.hop * Math.PI) * 0.45
        squash = 1 + Math.sin(this.hop * Math.PI * 2) * 0.1
      }
    } else if (!this.walking && !this.moves.idle && !this.calm) {
      // The animals ship with no idle pose, so breathe for them.
      squash = 1 + Math.sin(time * 3 + this.root.id) * 0.025
    }
    this.body.position.y = y
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash))
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt)
      this.body.rotation.y = Math.sin(this.shake * 32) * 0.4 * Math.min(1, this.shake * 3)
    } else this.body.rotation.y = 0
  }

  head(height: number): Vector3 {
    return new Vector3(this.root.position.x, this.root.position.y + height, this.root.position.z)
  }

  dispose(): void {
    this.halt()
    this.mixer.stopAllAction()
    this.root.removeFromParent()
  }
}
