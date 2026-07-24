# Space Robot Avatar — Codex Imagegen Smoke Design

**Status:** Approved by Leon (2026-07-24)
**Asset:** First project-ready Hero avatar and live Codex Imagegen smoke test

## Goal

Create a useful first pixel-art avatar for Space Tracker while verifying the
Codex built-in image provider through the reusable Game Asset Studio workflow.
The result must be a real project asset with preserved provenance and deterministic
QA, not a disposable provider fixture.

## Asset Brief

The character is a friendly, front-facing space robot with a retro boxy silhouette.
It should read clearly at 96×96:

- neutral silver and graphite body;
- off-white face screen;
- thick comic-ink outline using the project's `#15110d` ink colour;
- simple, expressive face;
- clearly separated accent panels that can be recoloured for future variants;
- crisp, chunky pixel shapes with no anti-aliased edges;
- no text, cast shadow, background scenery, or tiny surface clutter.

The first version uses a neutral metal base so it can become a reusable character
master. Future colour variants may replace the accent panels without changing the
robot's silhouette or identity.

## Generation and Processing

Run one live generation with Codex's built-in Imagegen provider. Ask for a single
character on a flat magenta chroma background. Preserve the provider output unchanged
as the immutable source and record the prompt, provider/model route, generation time,
and source hash.

Process that source deterministically:

1. remove the chroma background;
2. crop to visible character pixels and pad to a square composition;
3. resize only with nearest-neighbour sampling;
4. export an exact 96×96 RGBA PNG;
5. verify transparent corners, non-empty alpha, intact silhouette, permitted
   dimensions, and no edge clipping;
6. create a nearest-neighbour enlarged preview for visual review.

The source serves both as the character/style master and as the input for this first
avatar. Imagegen is not trusted to produce exact final dimensions or transparency;
those are enforced by the local pipeline.

## Outputs and Integration

The asset contract declares this requested base destination:

- file: `public/assets/avatars/space-robot-v1.png`

Integration resolves that declaration to an absent, content-versioned destination
without overwriting:

- authoritative file: `public/assets/avatars/space-robot-v1-bc0bcc6000ab.png`
- runtime URL: `/assets/avatars/space-robot-v1-bc0bcc6000ab.png`
- avatar registry entry: the existing `robot` item in `src/data/avatars.ts`

The version token comes from the final processed PNG digest, not the immutable
provider source. The integration plan also records the full final
`source_sha256` and requires it to match before the no-overwrite copy.

Generation and processing stop at an approval preview. Until Leon approves the
rendered robot, the current robot emoji/SVG entry remains unchanged. After approval,
integration changes only that entry's image source; the other five avatars and all
creature sprite definitions remain untouched. Rollback is the corresponding one-line
registry reversal plus removal of the content-versioned PNG.

Both the declared base path and authoritative resolved path must be absent before
integration. If either exists or becomes unsafe, the workflow fails closed and does
not overwrite it.

## Validation and Evidence

The smoke-test record must retain:

- exact generation prompt and provider/model route;
- immutable source hash and final output hash;
- processing parameters and QA result;
- native-size and enlarged visual previews;
- Leon's approval or rejection;
- final integration and verification result.

The live run manifest and project-profile snapshot remain local-only because they
contain canonical safety paths. Portable provider reporting is committed in the
workflow's owning repository, while Space Tracker commits the approved final PNG,
catalog regression, catalog URL, and these portable project documents.

After approval and integration, verify:

- the PNG is exactly 96×96 RGBA and has transparent corners;
- the avatar selector renders the Space Robot asset;
- relevant avatar/selector tests pass;
- TypeScript typecheck passes;
- the production build passes.

The provider is marked verified only if the live generation completes and the
representative output passes deterministic QA and visual review. A failed or rejected
render is still recorded honestly and does not replace the existing avatar.

## Scope Boundaries

This smoke test covers one static Hero avatar only. It does not batch the remaining
avatars, create 32×32 creature animation strips, change `CBSprite`, replace the other
placeholder avatars, or define a universal Space Tracker art bible. Those remain
follow-on work informed by the approved robot master and the observed provider result.
