// scripts/phonics/lib.mjs
// Pure helpers for generate.mjs. Tested by lib.test.mjs (Vitest).

/** Longest a clip may run, by class. A sound's own trimMs wins. */
export const CLASS_TRIM_MS = { short: 150, long: 700, vowel: 400 }

const FADE_S = 0.02

export const INSTRUCTIONS =
  'Australian English. You are a primary school teacher modelling phonics sounds for a young child. ' +
  'Say exactly the text given, clearly and on its own, with no extra words and no letter names.'

export function trimMsFor(sound) {
  return sound.trimMs ?? CLASS_TRIM_MS[sound.class]
}

/** ffmpeg -af chain that cuts a voice take down to just the target sound. */
export function shapeFilter(sound) {
  const t = trimMsFor(sound) / 1000
  const stripLead = 'silenceremove=start_periods=1:start_threshold=-45dB'
  if (sound.strategy === 'word-offset') {
    // Reverse, drop the (now leading) trailing silence, keep t seconds, reverse back.
    return ['areverse', stripLead, `atrim=0:${t}`, 'asetpts=PTS-STARTPTS', 'areverse', `afade=t=in:d=${FADE_S}`].join(',')
  }
  return [stripLead, `atrim=0:${t}`, 'asetpts=PTS-STARTPTS', `afade=t=out:st=${(t - FADE_S).toFixed(3)}:d=${FADE_S}`].join(',')
}

/** Gain in dB that brings a clip's peak to -1 dBFS, from `-af volumedetect` output. */
export function peakGainDb(volumedetectOutput) {
  const match = /max_volume:\s*(-?[\d.]+) dB/.exec(volumedetectOutput)
  if (!match) throw new Error('volumedetect: no max_volume in output')
  return -1 - Number(match[1])
}

export function parseArgs(argv) {
  const opts = { only: null, model: 'gpt-4o-mini-tts', voice: 'coral' }
  const value = (i, flag) => {
    const v = argv[i]
    if (!v || v.startsWith('--')) throw new Error(`${flag} needs a value`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--only') opts.only = value(++i, arg).split(',').map((s) => s.trim()).filter(Boolean)
    else if (arg === '--model') opts.model = value(++i, arg)
    else if (arg === '--voice') opts.voice = value(++i, arg)
    else if (arg === '--all') opts.only = null
    else throw new Error(`Unknown argument: ${arg}`)
  }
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
