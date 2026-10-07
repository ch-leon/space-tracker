// scripts/phonics/generate.mjs
// Generates Read & Feed phonics clips (public/sounds/phonics/<id>.mp3) with an AI voice.
// Dev-only: never runs in CI or in the app. Spec: docs/superpowers/specs/2026-10-07-read-and-feed-design.md
//
//   OPENAI_API_KEY=... node scripts/phonics/generate.mjs --only b,d,g,k,p,t   # the spike
//   OPENAI_API_KEY=... node scripts/phonics/generate.mjs --all                # every clip
//   options: --model <name> (default gpt-4o-mini-tts) · --voice <name> (default coral)
//
// Needs ffmpeg on PATH. To replace a clip with a recording, drop <id>.mp3 into
// public/sounds/phonics/ and set that manifest entry's "source" to "recorded" — the
// generator then skips it.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTRUCTIONS, manifestEntry, parseArgs, peakGainDb, shapeFilter } from './lib.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', '..', 'public', 'sounds', 'phonics')
const manifestPath = join(outDir, 'manifest.json')

function ffmpeg(args, what) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`ffmpeg failed (${what}):\n${run.stderr}`)
  return run.stderr // ffmpeg reports on stderr
}

const opts = parseArgs(process.argv.slice(2))
const key = process.env.OPENAI_API_KEY
if (!key) {
  console.error('OPENAI_API_KEY is not set. It is only needed while generating; never commit it.')
  process.exit(1)
}

const sounds = JSON.parse(readFileSync(join(here, 'sounds.json'), 'utf8'))
if (opts.only) {
  const unknown = opts.only.filter((id) => !sounds.some((s) => s.id === id))
  if (unknown.length) throw new Error(`Unknown phoneme ids: ${unknown.join(', ')}`)
}
const selected = opts.only ? sounds.filter((s) => opts.only.includes(s.id)) : sounds

mkdirSync(outDir, { recursive: true })
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
const tmp = mkdtempSync(join(tmpdir(), 'phonics-'))

try {
  for (const sound of selected) {
    if (manifest[sound.id]?.source === 'recorded') {
      console.log(`skip ${sound.id}: recorded clip`)
      continue
    }
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        voice: opts.voice,
        input: sound.input,
        instructions: INSTRUCTIONS,
        response_format: 'wav',
      }),
    })
    if (!res.ok) throw new Error(`speech ${sound.id}: HTTP ${res.status} ${await res.text()}`)
    const raw = join(tmp, `${sound.id}-raw.wav`)
    const shaped = join(tmp, `${sound.id}-shaped.wav`)
    writeFileSync(raw, Buffer.from(await res.arrayBuffer()))
    ffmpeg(['-i', raw, '-af', shapeFilter(sound), '-ac', '1', '-ar', '24000', shaped], `shape ${sound.id}`)
    const gain = peakGainDb(ffmpeg(['-i', shaped, '-af', 'volumedetect', '-f', 'null', '-'], `measure ${sound.id}`))
    ffmpeg(
      ['-i', shaped, '-af', `volume=${gain.toFixed(2)}dB`, '-codec:a', 'libmp3lame', '-b:a', '64k', join(outDir, `${sound.id}.mp3`)],
      `encode ${sound.id}`,
    )
    manifest[sound.id] = manifestEntry(sound, { model: opts.model, voice: opts.voice, now: new Date().toISOString() })
    console.log(`ok ${sound.id} ("${sound.input}")`)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
  const ordered = Object.fromEntries(sounds.filter((s) => manifest[s.id]).map((s) => [s.id, manifest[s.id]]))
  writeFileSync(manifestPath, JSON.stringify(ordered, null, 2) + '\n')
}
