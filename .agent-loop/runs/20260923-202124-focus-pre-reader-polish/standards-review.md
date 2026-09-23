# Standards + Test Review (re-review) — Focus pre-reader polish (#79 #80 #81 #82) at c1dd306

Reviewer: fresh-context session, isolated worktree `.claude/worktrees/agent-ab14a66a89917ed21`, detached at
`c1dd306` (branch `leon/gh-79-82-focus-pre-reader-polish`). Merge base `c2cacfc`, unchanged.

The range now has 5 commits: 463b1c9 (#79), 924887b (#80), e9a5135 (#81), 5bcf29f (#82) and **c1dd306**, the
review fix-up. Scope of this pass: `git show c1dd306` and the resulting behaviour. The earlier findings against
5bcf29f are carried forward where still open. The fix touches 3 files, +78/−19; the whole branch is 4 files,
+408/−31.

## Checks at c1dd306 (reviewer worktree; `node_modules` already installed)

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | clean |
| `npx vitest run src/features/focus` | 0 | 2 files, **35** tests passed |
| `npm run lint` | 0 | clean |
| `npm test` | 0 | 53 files, **459** tests passed |
| `npm run build` | 0 | built; the only warning is the existing >500 kB chunk. The `dist` contains 🛸 and `"Mission progress"`, so it is the c1dd306 build. |

Behaviour checks:
- **Browser.** `vite preview` was served from **this** worktree; `lsof` confirmed the server's cwd is
  `agent-ab14a66a89917ed21`. I seeded localStorage and offset `Date.now`, then measured at idle, 50% and done
  and pressed a real Tab key to test the focus ring. The server was stopped afterwards.
- **Repro.** The esbuild and jsdom pilot-switch repro was re-run at c1dd306, plus a control run at 5bcf29f.

## Fix verification (standards items)

- **S1 fixed.** `FocusPage.tsx:184`: `opacity: !selected && phase === 'idle' ? 0.82 : undefined`.
  - Browser, running at 50%: the effective opacity (fieldset × button) is 0.2 for all four modes, selected
    included, so the selected mode is no longer the faintest. Selection still reads through the ring and
    `scale(1.06)`.
  - Browser, idle: the unselected modes are 0.82 and the selected one is 1.
- **S2 fixed.** `FocusPage.tsx:178-180`: selection is now a `boxShadow` double ring, and `outline` and
  `outlineOffset` are gone.
  - Browser: Tab from MICRO landed on QUICK (selected). `:focus-visible` matched, and the computed outline is
    `3px solid rgb(43,111,214)` at offset 2px.
  - The screenshot shows the blue focus ring drawn over the paper and ink ring.
  - The computed `box-shadow` is `paperHi 0 0 0 4px, ink 0 0 0 8px, ink 5px 5px 0 0`.
- **S4 fixed.** `FocusPage.tsx:234,238`: `aria-label="Mission progress"` is static, the value is in
  `aria-valuenow` and `aria-valuetext` ("50 percent"), and `data-progress` was removed. Confirmed in the
  browser (`data-progress` null).

## Standards axis

### Blocking
- None.

### Non-blocking
- **S15 (new) · Hand-copied panel shadow.** `src/features/focus/FocusPage.tsx:179`.
  - The selected ring re-types cbPanel's offset shadow as `5px 5px 0 0 ${CB.ink}` instead of reusing
    `CB_SHADOW`, which `design-system/index.ts:3` exports.
  - If the panel shadow token changes, the selected panel will silently drift from its siblings.
  - Fix: `` `0 0 0 4px ${CB.paperHi}, 0 0 0 8px ${CB.ink}, ${CB_SHADOW}` ``.
- **S16 (new) · Ring touches the neighbours.** `src/features/focus/FocusPage.tsx:178-180` with `:160`
  (`gap-2`).
  - The 8px spread ring plus `scale(1.06)` reaches the neighbouring panels across the 8px gap.
  - In the browser screenshot it sits flush against MICRO and DEEP with no overlap artefacts. Cosmetic;
    watch it on the narrow iPad portrait layout.
- **Carried forward, still open:**
  - S3: the `:active` squish is lost to the inline transform (`FocusPage.tsx:174`).
  - S5: no `CBDots` halftone on the colour panels (`:173`).
  - S6: `rotationFor` would replace the hand-rolled tilt (`:163`).
  - S7: the icon and burst size ladders are keyed to the array index (`:15,188`).
  - S8: the 10px label contrast on blue (`:200`).
  - S9: `text-white` (`:211,273`).
  All were nits or follow-ups, and none regressed.
- **Clean (re-confirmed on the fix):**
  - No ad-hoc hex was added. The ring uses `CB.paperHi` and `CB.ink`, and the 🛸 icon swap is data-only
    (`modes.ts:14`).
  - No new imports or layering changes.
  - Wake and rocket stay GPU-only (`scaleX` / `translateX`).

## Test axis

### Blocking
- None. The B2 regression test that was a condition of the first review now exists and fails on the old code:
  `FocusPage.test.tsx:357-377` switches pilot after a win and asserts Ben has no burst and Ava bursts exactly
  once. The control repro at 5bcf29f shows Ben bursting on the switch.

### Non-blocking
- **T9 (new) · The B1 guard checks a class name, not the clip.** `src/features/focus/FocusPage.test.tsx:315-320`.
  - It asserts `className` doesn't contain `overflow-hidden`. That locks the specific cause, but not the
    behaviour: clipping could come back via `overflow-clip`, `contain: paint` or a clipped wrapper.
  - This is acceptable given that jsdom has no layout. The T7 follow-up, a Playwright or visual smoke of
    `/focus`, is the real guard.
- **T10 (new) · New tests assert inline styles.** `src/features/focus/FocusPage.test.tsx:221-238` and `:249-262`.
  - The ring test asserts the `style.boxShadow` string (ink colour plus `8px`), and the dim test asserts
    `style.opacity === ''`.
  - These are the same kind of implementation-detail checks as T1 and will break on a harmless move to
    classes. `aria-pressed` is already asserted too. Acceptable as S1/S2 locks.
- **T3 mostly resolved.** The wake tests now read `getByRole('progressbar')` with `aria-valuenow` and
  `aria-valuetext` (`FocusPage.test.tsx:265-305`), and `data-progress` is gone. `data-mode` and
  `data-species` hooks remain; that is a minor nit.
- **Carried forward, still open:**
  - T1: the older inline-style tests at `:210-219`.
  - T2: the weak width/left test at `:307-313`.
  - T4: no wake-hold-while-paused assertion.
  - T5: no `fanfare` spy.
  - T6: the side-effects test doesn't check `st_star_spends` (`:416-428`). The browser again showed
    `st_star_spends` `[]` and bonus `{kidA: 4}`.
  - T7: layout smoke follow-up.
