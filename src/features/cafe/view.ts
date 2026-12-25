import { createContext, useContext } from 'react'
import type { CafeWorld } from './game'
import type { ChefId } from './world/layout'

/** Everything the page asks of the 3D cafe. `world/stage.ts` is the real one. */
export interface CafeView extends CafeWorld {
  /** Small pictures of food, burger layers, animals and chefs, by id. */
  thumbs: Readonly<Record<string, string>>
  /** Keep a page element sitting on top of something in the room. */
  pin(key: string, element: HTMLElement | null): void
  tapFloor(clientX: number, clientY: number): void
  tickle(who: 'cat' | 'chef'): void
  setChef(id: ChefId): void
  setDecor(count: number): void
  showGift(): void
  openGift(index: number): Promise<void>
  dispose(): void
}

export type MakeView = (canvas: HTMLCanvasElement, calm: boolean) => Promise<CafeView>

/** Three.js and the models are heavy, so they only load when a child opens the Cafe. */
export const loadView: MakeView = async (canvas, calm) => {
  const [{ Stage }, { default: url }] = await Promise.all([import('./world/stage'), import('./world/cafe.glb?url')])
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The cafe models did not load (${response.status})`)
  return Stage.create({ canvas, models: await response.arrayBuffer(), calm })
}

export const ViewContext = createContext<CafeView | null>(null)

export function useView(): CafeView {
  const view = useContext(ViewContext)
  if (!view) throw new Error('useView needs the cafe to be open')
  return view
}
