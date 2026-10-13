# Read & Feed verification (branch claude/read-and-feed)

Spec: `docs/superpowers/specs/2026-10-07-read-and-feed-design.md` · Plan: `docs/superpowers/plans/2026-10-07-read-and-feed.md` (see its "Amendments made during the build" table).

## Required checks (`.agent-loop/checks.yml`), run at the PR head

| Check | Command | Result |
|---|---|---|
| delivery:check | `npm run delivery:check` | exit 0 (329/329) |
| typecheck | `npm run typecheck` | exit 0 |
| lint | `npm run lint` | exit 0 (1 pre-existing warning, `DaysPage.tsx:91`) |
| test | `npm test` | 69 files, 710 passed, exit 0 (baseline before the branch: 55 files, 539) |
| build | `npm run build` | exit 0 (precache 8 entries; no clips yet) |
| rls-test | n/a | no database change |

## Reviews (fresh-context subagents)

Every task batch had a spec-compliance review and a code-quality review; every finding was fixed in a follow-up commit and re-reviewed until approved.

- Tasks 1–2 (types, clip player): quality found `playClip` could hang on a suspended/`interrupted` iOS context → settle timer, typed phoneme ids, `interrupted` resume (`2acc1c1`).
- Task 3 (generator): manifest only written in `finally` (empty/inconsistent on failure or kill), word-offset leading pause, no-arg default re-voicing everything → `1337b02`.
- Task 4 (`/sounds`, Andika): approved; offline font caching moved to Task 16a (`84aabb4`).
- Task 6 (content): pictures kids name differently could mark a correct child wrong (alligator/crocodile, nut/peanut, net/goal, gift/present, iguana/lizard, cup-with-straw, socks/x, queen/princess…) → replacements + `aka` names (`b4291d7`, `59df2c9`).
- Tasks 7–9 (groups, mastery, scene): a 27-word unlock group (≈18–31 rounds with nothing new) → word groups in chunks of ≤ 6; `unlocked` clamp; cap/edge tests (`12fc507`).
- Tasks 10–11 (picker, reducer): rhyme-only word distractors, /k/ offering /kw/, *in* with non-containers, untested fresh-request state → `b2ada2d`.
- Tasks 12–13 (hook, UI pieces): third card wrapped at 768 px beside the sidebar, *in* scenes hid the animal, letter not tappable, no keyboard activation, chomp widened the page → `ef76615`.
- Task 14 (page): beats shorter than their audio (overlapping sound-outs, next letter sound drowned), speech after leaving/muting → `1fc9ede`, `3c838f3`; speech priming in the PLAY tap (`599f523`).
- Tasks 15/16a/17: level buttons wrap together, stronger test, glossary note (`559803f`).
- Whole-branch final review: last sound-out letter never lit when muted, backward placement didn't stick, corrupt saved progress could crash Family HQ → `690e406`, `cb76921`, `bdd82f2`; spec/PRD drift → `c1ca799`. Final verdict: **Ready**.

## Browser verification (built-in browser, local auth mode, dev server on :5188)

- **iPad portrait 768×1024, Letters:** crew dots show companions; sign shows the letter (Andika) + 🔊; three 152 px cards fit one row; a full round played: wrong tap greys the card out, five right answers → "YUM! ★ +5"; `st_read_wins` and `bonusByDate` record 5 stars once; first-try progress recorded, the mis-tapped letter left out. `scrollHeight === innerHeight` (no page scroll); no Read-page button under 64 px; no console errors.
- **Words (unlocked 3):** "tag" with tap/sad/tag; a wrong tap lights t → a → g (last letter included) then clears; no page scroll.
- **Sentences (unlocked 3):** "the hen is in the cup" wraps to two lines; scenes "hen under cup", "cat in cup", "hen in cup" render inside the cards; no page scroll.
- **320×568:** no horizontal overflow (vertical scroll allowed, as in Days).
- **`/sounds`:** 26 Play buttons, "No clips yet" notice, not in the nav. **Family HQ → Mini-apps:** 📖 Read ON; Reading levels rows show each child's level and "knows X of Y"; level buttons disabled outside parent mode.

## Not verified

- **Anything audible**, and real **iPad Safari** behaviour (Web Audio unlock, speech priming, `onend` delivery). No phonics clips exist yet (generation needs `OPENAI_API_KEY`), so the letter stage currently has no request sound or hint audio; words/sentences speech works.
- The gobble/chomp animations by eye.
