# Space Robot Avatar Smoke Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate, verify, approve, and integrate one project-ready 96×96 Space Robot avatar while recording a real Codex Imagegen provider smoke test.

**Architecture:** Codex Imagegen creates one immutable high-resolution source on a flat magenta background. Game Asset Studio records that source against distinct style-master and representative manifest entries, deterministically removes chroma, resizes and quantizes the outputs, runs QA, and binds owner approval to a preview hash. Only the approved representative is copied to the public asset path and referenced by the existing typed avatar catalog.

**Tech Stack:** Codex built-in Imagegen, Game Asset Studio Python/Pillow pipeline, React, TypeScript, Vitest, Vite

---

## File Map

- Create `docs/game-assets/specs/space-robot-avatar-v1.json`: committed provider-neutral asset contract and exact generation prompt.
- Create `work/game-assets/space-robot-avatar-v1/`: local-only generated run manifest, immutable source, processed outputs, QA, previews, and integration plan; the manifest and profile retain canonical safety paths and are not committed.
- Create `public/assets/avatars/space-robot-v1-bc0bcc6000ab.png`: approved 96×96 transparent project asset at the safe final-processed-digest resolution of the declared `public/assets/avatars/space-robot-v1.png` base.
- Create `src/data/avatars.test.ts`: catalog regression proving the stable robot ID resolves to the new public URL.
- Modify `src/data/avatars.ts`: replace only the existing `robot` placeholder source.
- Modify `/Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/evals/provider-smoke.md`: record the observed Codex result and the user-deferred Gemini result.

### Task 1: Prepare the Versioned Asset Run

**Files:**
- Create: `docs/game-assets/specs/space-robot-avatar-v1.json`
- Create: `work/game-assets/space-robot-avatar-v1/`

- [ ] **Step 1: Create the exact asset specification**

Create `docs/game-assets/specs/space-robot-avatar-v1.json`:

```json
{
  "master_asset_id": "space-robot-style-master-v1",
  "representative_asset_id": "space-robot-avatar-v1",
  "assets": [
    {
      "id": "space-robot-style-master-v1",
      "family": "space-robot",
      "kind": "reference",
      "logical_size": [96, 96],
      "output_path": "processed/space-robot-style-master-v1.png",
      "project_destination": "work/game-assets/library/space-robot-style-master-v1.png",
      "prompt": "Create one friendly retro boxy space robot character for a kid-facing comic-book family routine game. Show a centered, front-facing, full-body neutral pose with a large readable silhouette, short sturdy limbs, a square torso, and a simple expressive face screen. Use crisp chunky pixel art, a restrained 16-colour feel, neutral silver and graphite metal, an off-white face screen, thick near-black comic ink outlines in #15110d, and clearly separated uncoloured accent panels for future recolouring. No text, logo, cast shadow, scenery, glow, gradients, tiny clutter, extra characters, or cropped parts. Put the robot alone on a perfectly flat solid #ff00ff magenta background, with no magenta anywhere on the robot and generous clear space on every side. Compose for deterministic reduction to an exact 96 by 96 transparent avatar.",
      "processing": {
        "chroma_key": "#ff00ff",
        "padding": 4,
        "max_palette": 24
      },
      "qa_requirements": {
        "expected_alpha": "required",
        "edge_policy": "transparent-padding",
        "human_review_required": ["identity", "style", "silhouette", "readability-at-96px", "transparency"]
      }
    },
    {
      "id": "space-robot-avatar-v1",
      "family": "space-robot",
      "kind": "sprite",
      "logical_size": [96, 96],
      "output_path": "processed/space-robot-v1.png",
      "project_destination": "public/assets/avatars/space-robot-v1.png",
      "prompt": "Create one friendly retro boxy space robot character for a kid-facing comic-book family routine game. Show a centered, front-facing, full-body neutral pose with a large readable silhouette, short sturdy limbs, a square torso, and a simple expressive face screen. Use crisp chunky pixel art, a restrained 16-colour feel, neutral silver and graphite metal, an off-white face screen, thick near-black comic ink outlines in #15110d, and clearly separated uncoloured accent panels for future recolouring. No text, logo, cast shadow, scenery, glow, gradients, tiny clutter, extra characters, or cropped parts. Put the robot alone on a perfectly flat solid #ff00ff magenta background, with no magenta anywhere on the robot and generous clear space on every side. Compose for deterministic reduction to an exact 96 by 96 transparent avatar.",
      "processing": {
        "chroma_key": "#ff00ff",
        "padding": 4,
        "max_palette": 24
      },
      "qa_requirements": {
        "expected_alpha": "required",
        "edge_policy": "transparent-padding",
        "human_review_required": ["identity", "style", "silhouette", "readability-at-96px", "transparency"]
      },
      "load_mode": "image",
      "integration_target": "src/data/avatars.ts",
      "catalog_key": "robot",
      "decorative": false,
      "semantic_role": "selectable-child-avatar",
      "accessible_label": "Space Robot avatar"
    }
  ]
}
```

- [ ] **Step 2: Prepare the run before making a provider call**

Run:

```bash
python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py prepare \
  --project-root "/Users/leoncreed-baker/Documents/Cavehole/Space tracker" \
  --run-id space-robot-avatar-v1 \
  --adapter react-web \
  --provider codex-imagegen \
  --model built-in \
  --assets-spec docs/game-assets/specs/space-robot-avatar-v1.json
```

Expected: exit 0; manifest created at `work/game-assets/space-robot-avatar-v1/asset-manifest.json`; provider is `codex-imagegen` / `built-in` and remains unlocked pending approval.

- [ ] **Step 3: Confirm the destination and run state**

Run:

```bash
test ! -e public/assets/avatars/space-robot-v1.png
python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py status \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json
```

Expected: both assets are planned; the final project destination is absent.

- [ ] **Step 4: Commit the prepared contract**

```bash
git add docs/game-assets/specs/space-robot-avatar-v1.json
git commit -m "chore(assets): define space robot avatar run" \
  -m "Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

### Task 2: Generate and Deterministically Finish the Representative

**Files:**
- Create: provider output in Codex's generated-image directory
- Create: `work/game-assets/space-robot-avatar-v1/sources/`
- Create: `work/game-assets/space-robot-avatar-v1/processed/`
- Create: `work/game-assets/space-robot-avatar-v1/qa/space-robot-approval.png`

- [ ] **Step 1: Load the image generation instructions**

Read the complete installed `imagegen` skill immediately before the provider call. Use the built-in provider, no API key, one generated image, and the exact prompt saved in both manifest prompt files.

- [ ] **Step 2: Generate one source image**

Call Codex built-in Imagegen once with the exact prompt from `prompts/space-robot-avatar-v1.txt`. Preserve the returned source file unchanged and record its absolute path and SHA-256.

Expected: one readable retro boxy robot on a uniform `#ff00ff` field with clear space on every side.

- [ ] **Step 3: Record the same immutable source for both manifest roles**

Set `SOURCE` to the returned absolute PNG path, then run:

```bash
python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py record-source \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --asset-id space-robot-style-master-v1 \
  --source "$SOURCE" \
  --prompt-id prompt-space-robot-style-master-v1

python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py record-source \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --asset-id space-robot-avatar-v1 \
  --source "$SOURCE" \
  --prompt-id prompt-space-robot-avatar-v1
```

Expected: two provenance records point to immutable copied source evidence with the same source hash and distinct saved prompt IDs.

- [ ] **Step 4: Process and validate both roles**

Run:

```bash
for ASSET in space-robot-style-master-v1 space-robot-avatar-v1; do
  python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py process \
    --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
    --asset-id "$ASSET"
done

python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py validate \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --asset-id space-robot-style-master-v1 \
  --asset-id space-robot-avatar-v1
```

Expected: both outputs are exact 96×96 RGBA PNGs; automated QA passes with no errors; transparent padding exists on all sides.

- [ ] **Step 5: Create the hash-bound visual approval sheet**

Run:

```bash
python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py preview \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --output work/game-assets/space-robot-avatar-v1/qa/space-robot-approval.png \
  --kind contact \
  --asset-id space-robot-style-master-v1 \
  --asset-id space-robot-avatar-v1
```

Expected: exit 0 and a preview record bound to the current output hashes.

### Task 3: Obtain Owner Approval and Produce the Integration Plan

**Files:**
- Modify: `work/game-assets/space-robot-avatar-v1/asset-manifest.json`
- Create: `work/game-assets/space-robot-avatar-v1/qa/react-integration-plan-processed-hash.json`

- [ ] **Step 1: Present native and enlarged previews to Leon**

Show the 96×96 processed representative and the contact sheet in Codex. Ask Leon to check the friendly identity, retro boxy silhouette, neutral palette, readability, transparent edge, and suitability as the existing `robot` avatar replacement.

Expected: explicit approval or rejection. Do not integrate on silence or an internal review.

- [ ] **Step 2: Persist explicit approval**

Only after Leon approves this exact preview, run:

```bash
python3 /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py approve \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --asset-id space-robot-style-master-v1 \
  --asset-id space-robot-avatar-v1 \
  --attested-by "owner:Leon Creed-Baker"
```

Expected: approval passes, provider/model lock to `codex-imagegen` / `built-in`, and approval is bound to current preview/output hashes.

- [ ] **Step 3: Generate a non-mutating integration plan**

Run:

```bash
uv run --project /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio \
  python /Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/game-asset-studio/scripts/game_asset_studio.py integration-plan \
  --manifest work/game-assets/space-robot-avatar-v1/asset-manifest.json \
  --output work/game-assets/space-robot-avatar-v1/qa/react-integration-plan-processed-hash.json \
  --asset-id space-robot-avatar-v1
```

Expected: `ready` is true; the plan retains the declared base
`public/assets/avatars/space-robot-v1.png`, resolves integration from the final
processed digest to absent
`public/assets/avatars/space-robot-v1-bc0bcc6000ab.png`, records the full
`source_sha256`, requires `source_sha256_must_match`, and names catalog key
`robot`, target `src/data/avatars.ts`, and React/web verification. Preserve the
earlier source-token plan as historical local evidence.

### Task 4: Integrate the Approved Avatar with TDD

**Files:**
- Create: `public/assets/avatars/space-robot-v1-bc0bcc6000ab.png`
- Create: `src/data/avatars.test.ts`
- Modify: `src/data/avatars.ts`

- [ ] **Step 1: Write the failing catalog regression**

Create `src/data/avatars.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import { AVATAR_OPTIONS } from './avatars'

describe('AVATAR_OPTIONS', () => {
  it('uses the approved project asset for the stable robot avatar ID', () => {
    expect(AVATAR_OPTIONS.find(({ id }) => id === 'robot')).toEqual({
      id: 'robot',
      src: '/assets/avatars/space-robot-v1-bc0bcc6000ab.png',
    })
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
npm test -- src/data/avatars.test.ts
```

Expected: FAIL because `robot.src` is still an inline SVG data URI.

- [ ] **Step 3: Copy the approved output without overwriting**

Run:

```bash
test ! -e public/assets/avatars/space-robot-v1.png
test ! -e public/assets/avatars/space-robot-v1-bc0bcc6000ab.png
mkdir -p public/assets/avatars
cp -n work/game-assets/space-robot-avatar-v1/processed/space-robot-v1-repair-1-repair-2.png \
  public/assets/avatars/space-robot-v1-bc0bcc6000ab.png
cmp work/game-assets/space-robot-avatar-v1/processed/space-robot-v1-repair-1-repair-2.png \
  public/assets/avatars/space-robot-v1-bc0bcc6000ab.png
test "$(shasum -a 256 public/assets/avatars/space-robot-v1-bc0bcc6000ab.png | awk '{print $1}')" = \
  bc0bcc6000ab92fbc2cec3335354a6bd79740a7fd02366d4e20aca64c795d826
```

Expected: the destination is newly created and byte-identical to the approved processed output.

- [ ] **Step 4: Replace only the robot registry source**

Change the final avatar entry in `src/data/avatars.ts` to:

```ts
  { id: 'robot', src: '/assets/avatars/space-robot-v1-bc0bcc6000ab.png' },
```

Do not change the other five placeholder entries.

- [ ] **Step 5: Run focused and project verification**

Run:

```bash
npm test -- src/data/avatars.test.ts src/features/family-hq/HeroEditorModal.test.tsx
npm test
npm run typecheck
npm run lint
npm run build
git diff --check
```

Expected: all commands exit 0. Confirm
`dist/assets/avatars/space-robot-v1-bc0bcc6000ab.png` byte-matches the public
source. Inspect the selector at runtime and confirm the content-versioned robot
request returns HTTP 200 with the approved hash and no console error.

- [ ] **Step 6: Commit the approved integration and evidence**

```bash
git add \
  docs/superpowers/specs/2026-07-24-space-robot-avatar-smoke-design.md \
  docs/superpowers/plans/2026-07-24-space-robot-avatar-smoke.md \
  public/assets/avatars/space-robot-v1-bc0bcc6000ab.png \
  src/data/avatars.ts \
  src/data/avatars.test.ts
git commit -m "feat(assets): add space robot avatar" \
  -m "Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

The `work/` run evidence is intentionally excluded because its manifest and profile
contain canonical safety paths. The portable provider report is committed in the
Game Asset Studio repository, while the final content-versioned asset and project
integration evidence are committed here.

### Task 5: Close the Reusable Provider Smoke Test

**Files:**
- Modify: `/Users/leoncreed-baker/Documents/Codex/2026-07-14/i/work/game-asset-studio-src/.worktrees/game-asset-studio/evals/provider-smoke.md`

- [ ] **Step 1: Record the observed Codex result**

Add the run ID, exact provider/model pair, Space Tracker project and asset ID, prompt/source/output/preview paths and hashes, automated QA result, Leon's visual decision, integration destination, and project verification commands. Mark Gemini `not run — deferred by user choice`; do not infer Gemini performance from the Codex result.

- [ ] **Step 2: Run the complete skill verification**

Run from the Game Asset Studio worktree:

```bash
uv run --extra test pytest -q
uv run python /Users/leoncreed-baker/.codex/skills/.system/skill-creator/scripts/quick_validate.py game-asset-studio
python3 game-asset-studio/scripts/game_asset_studio.py --help
rg -n '\b(TBD|TODO|FIXME)\b' game-asset-studio tests evals
git diff --check
```

Expected: 556 tests pass; quick validation reports `Skill is valid!`; raw help exits 0; placeholder scan has no matches; diff check exits 0.

- [ ] **Step 3: Commit the end-to-end skill verification**

```bash
git add \
  tests/test_end_to_end.py \
  game-asset-studio/scripts/gas/cli.py \
  game-asset-studio/scripts/gas/safe_fs.py \
  game-asset-studio/scripts/game_asset_studio.py \
  tests/test_cli.py \
  evals/provider-smoke.md
git commit -m "test: verify game asset studio end to end"
```

- [ ] **Step 4: Install only into an absent target and verify byte identity**

Run:

```bash
test ! -e /Users/leoncreed-baker/.codex/skills/game-asset-studio
cp -R game-asset-studio /Users/leoncreed-baker/.codex/skills/game-asset-studio
diff -qr game-asset-studio /Users/leoncreed-baker/.codex/skills/game-asset-studio
uv run python /Users/leoncreed-baker/.codex/skills/.system/skill-creator/scripts/quick_validate.py \
  /Users/leoncreed-baker/.codex/skills/game-asset-studio
```

Expected: the target was absent, source and installed skill are byte-identical, and installed validation reports `Skill is valid!`.

- [ ] **Step 5: Perform fresh installed-skill discovery and a non-mutating dry run**

Start a fresh Codex task, confirm `game-asset-studio` appears in skill discovery, and use the installed CLI to prepare a temporary generic run outside Space Tracker. Confirm it creates a manifest without provider calls or project mutations, then delete only that temporary run.
