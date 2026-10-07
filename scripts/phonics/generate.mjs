// scripts/phonics/generate.mjs
// Generates Read & Feed phonics clips (public/sounds/phonics/<id>.mp3) with an AI voice.
// Dev-only: never runs in CI or in the app. Spec: docs/superpowers/specs/2026-10-07-read-and-feed-design.md
//
//   read -rs OPENAI_API_KEY && export OPENAI_API_KEY      # type or paste the key: it is not echoed or kept in shell history
//   node scripts/phonics/generate.mjs --only b,d,g,k,p,t  # the spike
//   node scripts/phonics/generate.mjs --all               # every clip
//   Pass one of --only <ids> or --all; there is no default.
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
  if (run.status !== 0) {
    // run.error is set when ffmpeg could not start at all (stderr is then null).
    const detail = [run.error?.message, run.stderr].filter(Boolean).join('\n')
    throw new Error(`ffmpeg failed (${what}):\n${detail}`)
  }
  return run.stderr // ffmpeg reports on stderr
}

const opts = parseArgs(process.argv.slice(2))
const key = process.env.OPENAI_API_KEY
if (!key) {
  console.error('OPENAI_API_KEY is not set. It is only needed while generating; never commit it.')
  process.exit(1)
}

// Fail here, in plain words, rather than after the first (paid) speech request.
const probe = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
if (probe.status !== 0) {
  const why = probe.error?.message ?? `"ffmpeg -version" exited ${probe.status}`
  console.error(`ffmpeg is required on PATH to shape the clips (macOS: brew install ffmpeg). ${why}`)
  process.exit(1)
}

const sounds = JSON.parse(readFileSync(join(here, 'sounds.json'), 'utf8'))
if (opts.only) {
  const unknown = opts.only.filter((id) => !sounds.some((s) => s.id === id))
  if (unknown.length) throw new Error(`Unknown phoneme ids: ${unknown.join(', ')}`)
}
const selected = opts.only ? sounds.filter((s) => opts.only.includes(s.id)) : sounds

const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {}
const tmp = mkdtempSync(join(tmpdir(), 'phonics-'))

/** Rewrites the manifest in sounds.json order. Runs after every clip, so a kill mid-run leaves it matching the mp3s on disk. */
function saveManifest() {
  const ordered = Object.fromEntries(sounds.filter((s) => manifest[s.id]).map((s) => [s.id, manifest[s.id]]))
  writeFileSync(manifestPath, JSON.stringify(ordered, null, 2) + '\n')
}

try {
  for (const sound of selected) {
    if (manifest[sound.id]?.source === 'recorded') {
      console.log(`skip ${sound.id}: recorded clip`)
      continue
    }
    try {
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
      if (!res.ok) throw new Error(`speech request failed: HTTP ${res.status} ${await res.text()}`)
      const raw = join(tmp, `${sound.id}-raw.wav`)
      const shaped = join(tmp, `${sound.id}-shaped.wav`)
      writeFileSync(raw, Buffer.from(await res.arrayBuffer()))
      ffmpeg(['-i', raw, '-af', shapeFilter(sound), '-ac', '1', '-ar', '24000', shaped], 'shape')
      const gain = peakGainDb(ffmpeg(['-i', shaped, '-af', 'volumedetect', '-f', 'null', '-'], 'measure'))
      mkdirSync(outDir, { recursive: true }) // only once there is a clip to write, so a failed run leaves nothing behind
      ffmpeg(
        ['-i', shaped, '-af', `volume=${gain.toFixed(2)}dB`, '-codec:a', 'libmp3lame', '-b:a', '64k', join(outDir, `${sound.id}.mp3`)],
        'encode',
      )
    } catch (err) {
      throw new Error(`${sound.id}: ${err?.message ?? err}`, { cause: err })
    }
    manifest[sound.id] = manifestEntry(sound, { model: opts.model, voice: opts.voice, now: new Date().toISOString() })
    saveManifest()
    console.log(`ok ${sound.id} ("${sound.input}")`)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
