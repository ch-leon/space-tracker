// scripts/phonics/lib.mjs
// Pure helpers for generate.mjs. Tested by lib.test.mjs (Vitest).

/** Longest a clip may run, by class. A sound's own trimMs wins. */
export const CLASS_TRIM_MS = { short: 150, long: 700, vowel: 400 }

const FADE_S = 0.02
/** A clip cut from the end of a word fades in over 5 ms only, so a stop like the /k/ in "box" isn't softened. */
const OFFSET_FADE_IN_S = 0.005
/** Silence kept after the sound in a trimmed tail, so the clip doesn't end on a hard edge. */
const TAIL_KEEP_S = 0.03
/** Long sounds and vowels end where the voice stops. Short stops are cut by length alone (their "uh" is the tail). */
const TAIL_TRIM_CLASSES = ['long', 'vowel']

export const INSTRUCTIONS =
  'Australian English. You are a primary school teacher modelling phonics sounds for a young child. ' +
  'Say exactly the text given, clearly and on its own, with no extra words and no letter names.'

export function trimMsFor(sound) {
  return sound.trimMs ?? CLASS_TRIM_MS[sound.class]
}

/** ffmpeg -af chain that cuts a voice take down to just the target sound. */
export function shapeFilter(sound) {
  const t = trimMsFor(sound) / 1000
  const silence = 'start_periods=1:start_threshold=-45dB'
  const stripLead = `silenceremove=${silence}`
  if (sound.strategy === 'word-offset') {
    // Reverse, drop the (now leading) trailing silence, keep t seconds, reverse back. Then drop the
    // pause before the sound (the closure before the /k/ in "box") and fade in very briefly.
    // That second strip only sees silence at the very start: a clip that opens on a faint vowel tail keeps
    // its pause. If /ks/ still starts late, shorten its trimMs so the cut lands inside the pause.
    return ['areverse', stripLead, `atrim=0:${t}`, 'asetpts=PTS-STARTPTS', 'areverse', stripLead, `afade=t=in:d=${OFFSET_FADE_IN_S}`].join(',')
  }
  // Long sounds and vowels also lose trailing silence (reverse, strip the now-leading silence, reverse back)
  // before the length cap, so they don't stretch the sounding-out hint. Short sounds are left exactly as cut.
  const stripTail = `areverse,silenceremove=${silence}:start_silence=${TAIL_KEEP_S},areverse`
  const chain = TAIL_TRIM_CLASSES.includes(sound.class) ? [stripLead, stripTail] : [stripLead]
  chain.push(`atrim=0:${t}`, 'asetpts=PTS-STARTPTS', `afade=t=out:st=${(t - FADE_S).toFixed(3)}:d=${FADE_S}`)
  return chain.join(',')
}

/** Gain in dB that brings a clip's peak to -1 dBFS, from `-af volumedetect` output. */
export function peakGainDb(volumedetectOutput) {
  const match = /max_volume:\s*(-?[\d.]+) dB/.exec(volumedetectOutput)
  if (!match) throw new Error('volumedetect: no max_volume in output')
  return -1 - Number(match[1])
}

export function parseArgs(argv) {
  const opts = { only: null, model: 'gpt-4o-mini-tts', voice: 'coral' }
  let chosen = false // --only or --all: never default to generating every clip
  const value = (i, flag) => {
    const v = argv[i]
    if (!v || v.startsWith('--')) throw new Error(`${flag} needs a value`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--only') {
      opts.only = value(++i, arg).split(',').map((s) => s.trim()).filter(Boolean)
      if (opts.only.length === 0) throw new Error(`${arg} needs a value`)
      chosen = true
    } else if (arg === '--model') opts.model = value(++i, arg)
    else if (arg === '--voice') opts.voice = value(++i, arg)
    else if (arg === '--all') {
      opts.only = null
      chosen = true
    } else throw new Error(`Unknown argument: ${arg}`)
  }
  if (!chosen) throw new Error('Pass --only <ids> or --all')
  return opts
}

export function manifestEntry(sound, { model, voice, now }) {
  return {
    id: sound.id,
    letter: sound.letter,
    exampleWord: sound.exampleWord,
    source: 'ai',
    provider: 'openai',
    model,
    voice,
    generatedAt: now,
  }
}
