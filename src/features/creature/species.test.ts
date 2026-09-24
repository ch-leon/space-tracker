import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  CLIP_NAMES,
  COLLECTION_SPECIES,
  STARTER_SPECIES,
  clipFor,
  isClipAuthored,
  locoClipFor,
  speciesFor,
} from './species'

describe('starter species registry', () => {
  it('offers at least 3 starters with unique keys', () => {
    expect(STARTER_SPECIES.length).toBeGreaterThanOrEqual(3)
    const keys = STARTER_SPECIES.map((s) => s.key)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('lists gearwolf as the first starter', () => {
    expect(STARTER_SPECIES[0].key).toBe('gearwolf')
  })

  it('every species declares every clip with sane metadata', () => {
    for (const species of [...STARTER_SPECIES, ...COLLECTION_SPECIES]) {
      for (const name of CLIP_NAMES) {
        const clip = species.clips[name]
        expect(clip.src).toContain(`/sprites/${species.key}/`)
        expect(clip.frameCount).toBeGreaterThan(0)
        expect(clip.fps).toBeGreaterThan(0)
      }
    }
  })

  it('sabertiger collection pack is 128×8 with run + jump', () => {
    const saber = speciesFor('sabertiger')
    expect(COLLECTION_SPECIES.some((s) => s.key === 'sabertiger')).toBe(true)
    expect(saber.clips.idle.frameWidth).toBe(128)
    expect(saber.clips.idle.frameCount).toBe(8)
    expect(saber.loco?.run?.frameCount).toBe(8)
    expect(locoClipFor(saber, 'run').src).toContain('/run.png')
  })

  it('gearwolf Natural pack has run + jump loco clips', () => {
    const wolf = speciesFor('gearwolf')
    expect(wolf.loco?.run?.src).toContain('/run.png')
    expect(locoClipFor(wolf, 'run').src).toContain('/run.png')
    expect(wolf.loco?.jump?.src).toContain('/jump.png')
    expect(locoClipFor(wolf, 'jump').src).toContain('/jump.png')
  })

  it('speciesFor finds by key and falls back to the first starter for unknown keys', () => {
    expect(speciesFor('ember').key).toBe('ember')
    expect(speciesFor('sabertiger').key).toBe('sabertiger')
    expect(speciesFor('nonsense').key).toBe(STARTER_SPECIES[0].key)
  })

  it('clipFor falls back to idle for a clip name the species lacks', () => {
    const species = STARTER_SPECIES[0]
    const stripped = { ...species, clips: { ...species.clips } }
    // @ts-expect-error — deliberately deleting to simulate missing art
    delete stripped.clips.celebrate
    expect(clipFor(stripped, 'celebrate')).toBe(stripped.clips.idle)
  })

  describe('authored-clip fallback (audit #77)', () => {
    it('isClipAuthored reflects the gearwolf manifest: full Natural pack authored', () => {
      const wolf = speciesFor('gearwolf')
      expect(isClipAuthored(wolf, 'celebrate')).toBe(true)
      expect(isClipAuthored(wolf, 'idle')).toBe(true)
      expect(isClipAuthored(wolf, 'run')).toBe(true)
      expect(isClipAuthored(wolf, 'jump')).toBe(true)
    })

    it('clipFor resolves gearwolf celebrate to its real sheet now that it is authored', () => {
      const wolf = speciesFor('gearwolf')
      expect(clipFor(wolf, 'celebrate').src).toBe('/sprites/gearwolf/celebrate.png')
    })

    it('clipFor still falls back to idle when a name is omitted from authored', () => {
      const wolf = speciesFor('gearwolf')
      const partial = { ...wolf, authored: ['idle', 'run'] as const }
      expect(clipFor(partial, 'celebrate').src).toBe('/sprites/gearwolf/idle.png')
    })

    it('a fully-authored species (sabertiger) keeps its real celebrate clip', () => {
      const saber = speciesFor('sabertiger')
      expect(isClipAuthored(saber, 'celebrate')).toBe(true)
      expect(clipFor(saber, 'celebrate').src.endsWith('/sabertiger/celebrate.png')).toBe(true)
    })

    it('a legacy species with no authored list is unaffected (behaviour unchanged)', () => {
      const ember = speciesFor('ember')
      expect(ember.authored).toBeUndefined()
      expect(isClipAuthored(ember, 'celebrate')).toBe(true)
      expect(clipFor(ember, 'celebrate').src.endsWith('/ember/celebrate.png')).toBe(true)
    })
  })

  // Locks species.authored to the art actually on disk — a manifest gaining/losing a
  // clip without the registry being updated to match would silently reintroduce the
  // #77 bug (an unauthored clip resolving to a src that 404s) or wrongly hide a clip
  // that's now real. Species with no manifest.json (legacy emoji-placeholder elementals)
  // ship no sheets at all and are skipped.
  describe('manifest drift (#77 follow-up)', () => {
    // Resolve from this file, not process.cwd(), so a different vitest cwd cannot make
    // the loop find zero manifests and pass vacuously.
    const spritesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../public/sprites')
    const withManifest = [...STARTER_SPECIES, ...COLLECTION_SPECIES].filter((s) =>
      existsSync(path.join(spritesDir, s.key, 'manifest.json')),
    )

    it('finds the shipped packs (gearwolf + sabertiger) on disk', () => {
      expect(withManifest.map((s) => s.key)).toEqual(expect.arrayContaining(['gearwolf', 'sabertiger']))
    })

    for (const species of withManifest) {
      const manifestPath = path.join(spritesDir, species.key, 'manifest.json')

      it(`${species.key}'s authored list matches its manifest.json clips`, () => {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as { clips: Record<string, unknown> }
        const manifestClips = Object.keys(manifest.clips).sort()
        const declared = species.authored
          ? [...species.authored].sort()
          : [...Object.keys(species.clips), ...Object.keys(species.loco ?? {})].sort()
        expect(manifestClips).toEqual(declared)
      })
    }
  })
})
