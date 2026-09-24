# Sprite pack — handoff root

Give an implementing agent **this folder** plus `artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`.

Do not wire packs into an app from the asset session. The live tracker is a different project.

```
sprite-pack/
  README.md
  sabertiger/     collection · Natural · 9 clips ready
  gearwolf/       starter    · Natural · 9 clips provisional (key locked)
```


Each species folder:

- `*.png` — transparent horizontal strips, 8 × 128 = 1024×128
- `manifest.json` — machine-readable
- `AGENT.md` — install + how to finish missing clips

Workbench / HD / rejects stay in `artifacts/sprites/<key>/`. Do not copy that folder into an app.
