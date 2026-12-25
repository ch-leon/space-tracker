// Bakes the Cafe's 3D models into one small file: src/features/cafe/world/cafe.glb
//
//   node scripts/cafe-art/bake.mjs <folder holding the five unzipped Kenney packs>
//
// Art is by Kenney (www.kenney.nl), CC0. Download each pack and unzip it into its own subfolder:
//   https://opengameart.org/content/cube-pets        https://opengameart.org/content/mini-characters
//   https://opengameart.org/content/mini-market      https://opengameart.org/content/food-kit
//   https://opengameart.org/content/furniture-kit
//
// The packs colour their models from a small palette image. Baking those colours onto the vertices
// lets every model share one material and ship with no textures.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { Document, Logger, NodeIO } from '@gltf-transform/core'
import { KHRMeshQuantization, KHRTextureTransform } from '@gltf-transform/extensions'
import { dedup, mergeDocuments, prune, quantize, resample, weld } from '@gltf-transform/functions'
import { getPixels } from 'ndarray-pixels'

const PETS = 'bunny caterpillar chick cow dog elephant fish giraffe hog lion monkey parrot pig tiger cat'
const CHEFS = 'female-a female-d female-e male-a male-c male-f robot alien'
const FOOD =
  'soda-glass donut-sprinkles ice-cream pancakes fries burger plate frying-pan pot cutting-board cake-birthday cupcake bottle-ketchup bottle-musterd'
const SHOP = 'wall wall-window gacha-machine display-flowers cash-register'
const FURNITURE =
  'kitchenCabinet kitchenCabinetDrawer kitchenStove kitchenFridge kitchenCoffeeMachine kitchenBlender tableRound chairCushion pottedPlant plantSmall1 plantSmall2 plantSmall3 rugRound lampRoundFloor radio televisionVintage bear loungeSofa bookcaseOpenLow'

/** The few movements the game uses, out of the thirty or so in the pack. */
const CLIPS = new Set(['idle', 'walk', 'run', 'pick-up', 'holding-both', 'interact-right', 'emote-yes', 'jump'])

const root = process.argv[2]
if (!root) throw new Error('Pass the folder that holds the unzipped packs')

const files = new Map()
;(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (/\.(glb|obj)$/.test(entry.name) && !/OBJ format/.test(path)) files.set(entry.name, path)
  }
})(root)

const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions([KHRMeshQuantization, KHRTextureTransform])
const out = new Document()
out.createBuffer()
const scene = out.createScene('cafe')

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toU16 = (c) => Math.round(Math.min(1, Math.max(0, c)) * 65535)

async function bakeColours(doc) {
  const material = doc.createMaterial('cafe')
  const cache = new Map()
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const uv = prim.getAttribute('TEXCOORD_0')
      const old = prim.getMaterial()
      const texture = old?.getBaseColorTexture()
      if (texture && !cache.has(texture)) cache.set(texture, await getPixels(texture.getImage(), texture.getMimeType()))
      const pixels = texture && cache.get(texture)
      const shift = old?.getBaseColorTextureInfo()?.getExtension('KHR_texture_transform')
      if (shift?.getRotation()) throw new Error('Rotated palettes are not handled')
      const [ou, ov] = shift?.getOffset() ?? [0, 0]
      const [su, sv] = shift?.getScale() ?? [1, 1]
      const factor = old?.getBaseColorFactor() ?? [1, 1, 1, 1]
      const count = prim.getAttribute('POSITION').getCount()
      const colours = new Uint16Array(count * 3)
      for (let i = 0; i < count; i++) {
        let rgb = factor.slice(0, 3)
        if (pixels && uv) {
          const [w, h] = pixels.shape
          const [u0, v0] = uv.getElement(i, [])
          const u = u0 * su + ou
          const v = v0 * sv + ov
          const x = Math.min(w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * w)))
          const y = Math.min(h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * h)))
          rgb = [0, 1, 2].map((c) => toLinear(pixels.get(x, y, c) / 255) * factor[c])
        }
        for (let c = 0; c < 3; c++) colours[i * 3 + c] = toU16(rgb[c])
      }
      const accessor = doc.createAccessor().setType('VEC3').setArray(colours).setNormalized(true).setBuffer(doc.getRoot().listBuffers()[0])
      for (const name of prim.listSemantics()) if (/^(TEXCOORD|TANGENT|COLOR)/.test(name)) prim.setAttribute(name, null)
      prim.setAttribute('COLOR_0', accessor).setMaterial(material)
    }
  }
}

/** Kenney's older furniture pack is OBJ + MTL: flat colours, no textures. */
function readObj(path) {
  const mtl = {}
  let current = ''
  for (const line of readFileSync(path.replace(/\.obj$/, '.mtl'), 'utf8').split('\n')) {
    const [key, ...rest] = line.trim().split(/\s+/)
    if (key === 'newmtl') current = rest.join(' ')
    if (key === 'Kd') mtl[current] = rest.map(Number)
  }
  const v = []
  const vn = []
  const position = []
  const normal = []
  const colour = []
  let rgb = [1, 1, 1]
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const [key, ...rest] = line.trim().split(/\s+/)
    if (key === 'v') v.push(rest.map(Number))
    if (key === 'vn') vn.push(rest.map(Number))
    if (key === 'usemtl') rgb = (mtl[rest.join(' ')] ?? [1, 1, 1]).map(toLinear)
    if (key !== 'f') continue
    const corners = rest.map((c) => c.split('/').map(Number))
    for (let i = 1; i < corners.length - 1; i++) {
      for (const [vi, , ni] of [corners[0], corners[i], corners[i + 1]]) {
        position.push(...v[vi - 1])
        normal.push(...vn[ni - 1])
        colour.push(...rgb.map(toU16))
      }
    }
  }
  const doc = new Document()
  const buffer = doc.createBuffer()
  const vec3 = (array) => doc.createAccessor().setType('VEC3').setBuffer(buffer).setArray(array)
  const prim = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial('cafe'))
    .setAttribute('POSITION', vec3(new Float32Array(position)))
    .setAttribute('NORMAL', vec3(new Float32Array(normal)))
    .setAttribute('COLOR_0', vec3(new Uint16Array(colour)).setNormalized(true))
  doc.createScene().addChild(doc.createNode(basename(path, '.obj')).setMesh(doc.createMesh().addPrimitive(prim)))
  return doc
}

async function add(file, name) {
  const path = files.get(file)
  if (!path) throw new Error(`Missing ${file} under ${dirname(join(root, 'x'))}`)
  const doc = file.endsWith('.obj') ? readObj(path) : await io.read(path)
  if (file.endsWith('.glb')) await bakeColours(doc)
  for (const clip of doc.getRoot().listAnimations()) {
    if (CLIPS.has(clip.getName())) clip.setName(`${name}|${clip.getName()}`)
    else clip.dispose()
  }
  await doc.transform(prune())
  const map = mergeDocuments(out, doc)
  for (const from of doc.getRoot().listScenes()) {
    const merged = map.get(from)
    const holder = out.createNode(`model:${name}`)
    for (const child of merged.listChildren()) holder.addChild(child)
    scene.addChild(holder)
    merged.dispose()
  }
}

for (const n of PETS.split(' ')) await add(`animal-${n}.glb`, n)
for (const n of CHEFS.split(' ')) await add(`character-${n}.glb`, `chef-${n}`)
for (const n of [...FOOD.split(' '), ...SHOP.split(' ')]) await add(`${n}.glb`, n)
for (const n of FURNITURE.split(' ')) await add(`${n}.obj`, n)

const [buffer, ...extra] = out.getRoot().listBuffers()
for (const accessor of out.getRoot().listAccessors()) accessor.setBuffer(buffer)
extra.forEach((b) => b.dispose())

await out.transform(
  resample(),
  weld(),
  dedup(),
  prune({ keepAttributes: true }),
  quantize({ quantizeColor: 16, quantizePosition: 12, quantizeNormal: 8 }),
)
const target = new URL('../../src/features/cafe/world/cafe.glb', import.meta.url)
const bytes = await io.writeBinary(out)
writeFileSync(target, bytes)
console.log(`${Math.round(bytes.length / 1024)} KB, ${scene.listChildren().length} models`)
