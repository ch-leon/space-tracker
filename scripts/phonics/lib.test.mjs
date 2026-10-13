// scripts/phonics/lib.test.mjs — runs under Vitest (`npm test`).
import { describe, expect, it } from 'vitest'
import sounds from './sounds.json'
import { CLASS_TRIM_MS, manifestEntry, parseArgs, peakGainDb, shapeFilter, trimMsFor } from './lib.mjs'

/** The ffmpeg filter names in a sound's chain, in order (parameters left out). */
const filterNames = (sound) => shapeFilter(sound).split(',').map((f) => f.split('=')[0])

describe('phonics generation helpers', () => {
  it('defines all 25 phonemes once, each with a known class and strategy', () => {
    expect(sounds).toHaveLength(25)
    expect(new Set(sounds.map((s) => s.id)).size).toBe(25)
    for (const s of sounds) {
      expect(Object.keys(CLASS_TRIM_MS)).toContain(s.class)
      expect(['isolated', 'word-onset', 'word-offset']).toContain(s.strategy)
      expect(s.input.length).toBeGreaterThan(0)
    }
  })

  it('cuts short sounds to 150 ms so the "uh" tail goes', () => {
    const b = sounds.find((s) => s.id === 'b')
    expect(trimMsFor(b)).toBe(150)
    expect(shapeFilter(b)).toContain('atrim=0:0.15')
    expect(shapeFilter(b)).toContain('afade=t=out:st=0.130:d=0.02')
  })

  it('cuts short sounds by length alone: strip the lead, trim, fade out, nothing else', () => {
    const b = sounds.find((s) => s.id === 'b')
    expect(shapeFilter(b)).toBe(
      'silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:0.15,asetpts=PTS-STARTPTS,afade=t=out:st=0.130:d=0.02',
    )
  })

  it('also trims trailing silence from long sounds and vowels, keeping 30 ms of tail', () => {
    for (const id of ['s', 'a']) {
      const sound = sounds.find((x) => x.id === id) // a long sound, then a vowel
      expect(filterNames(sound)).toEqual(['silenceremove', 'areverse', 'silenceremove', 'areverse', 'atrim', 'asetpts', 'afade'])
      // The tail is stripped after the lead and before the length cap.
      expect(shapeFilter(sound)).toContain(
        'start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,atrim=0:',
      )
    }
  })

  it('gives only long sounds and vowels the tail trim; no short sound is touched by it', () => {
    for (const sound of sounds.filter((x) => x.strategy !== 'word-offset')) {
      const reverses = filterNames(sound).filter((name) => name === 'areverse').length
      expect(reverses, sound.id).toBe(sound.class === 'short' ? 0 : 2)
    }
  })

  it('lets a sound override its class trim', () => {
    expect(trimMsFor({ class: 'vowel', trimMs: 220 })).toBe(220)
  })

  it('keeps the end of the word for word-offset sounds (x from "box")', () => {
    const filter = shapeFilter(sounds.find((s) => s.id === 'ks'))
    expect(filter.startsWith('areverse,')).toBe(true)
    expect(filter.split('areverse')).toHaveLength(3) // reversed, then reversed back
    // Back the right way round, the pause before the /k/ is stripped, then a very short fade-in.
    expect(filter.slice(filter.lastIndexOf('areverse'))).toMatch(/^areverse,silenceremove=[^,]+,afade=t=in:d=0\.005$/)
  })

  it('computes the gain that peaks a clip at -1 dBFS', () => {
    expect(peakGainDb('[Parsed_volumedetect_0 @ 0x1] max_volume: -7.5 dB')).toBeCloseTo(6.5)
    expect(() => peakGainDb('nothing here')).toThrow(/max_volume/)
  })

  it('parses --only, --model and --voice', () => {
    expect(parseArgs(['--only', 'b,d,g'])).toEqual({ only: ['b', 'd', 'g'], model: 'gpt-4o-mini-tts', voice: 'coral' })
    expect(parseArgs(['--all', '--model', 'm', '--voice', 'v'])).toEqual({ only: null, model: 'm', voice: 'v' })
    expect(parseArgs(['--all'])).toEqual({ only: null, model: 'gpt-4o-mini-tts', voice: 'coral' })
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown argument/)
    expect(() => parseArgs(['--only'])).toThrow(/needs a value/)
    expect(() => parseArgs(['--only', ','])).toThrow(/needs a value/) // no ids is not a choice
  })

  it('makes you choose: no --only or --all is an error, never a silent run of everything', () => {
    expect(() => parseArgs([])).toThrow('Pass --only <ids> or --all')
    expect(() => parseArgs(['--model', 'm', '--voice', 'v'])).toThrow('Pass --only <ids> or --all')
  })

  it('records where each clip came from', () => {
    const s = sounds.find((x) => x.id === 's')
    expect(manifestEntry(s, { model: 'm', voice: 'v', now: '2026-10-07T00:00:00.000Z' })).toEqual({
      id: 's',
      letter: 's',
      exampleWord: 'sun',
      source: 'ai',
      provider: 'openai',
      model: 'm',
      voice: 'v',
      generatedAt: '2026-10-07T00:00:00.000Z',
    })
  })
})
