# Hosting the Space Tracker PWA

Preview-only hosting for the family app. The chosen host is **Vercel Hobby**.
There is no production URL, and `main` does not auto-deploy. Leon configures the
Vercel env vars and the Supabase Auth redirect URLs, and Leon runs the first
Preview deploy after this change merges.

Do not deploy from this repo change, and do not apply or repair live Supabase
migrations from it.

## Build

```bash
npm ci
npm run build   # outputs dist/
```

Vite inlines these two variables at build time. They are the only Supabase
credentials the client bundle may use:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Never commit real secrets, a `service_role` key, or live project credentials.
Never put `service_role` (or any other privileged key) in a `VITE_*` variable.
`.env*` stays git-ignored; copy `.env.example` and fill it locally.

`npm run test:rls` is a separate live-database check. It reads
`VITE_SUPABASE_URL` or `SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` or
`SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. It is not part of CI.
Without those values the suite skips, and a skip does not count as proof.

## Vercel Hobby, Preview only

- Repo root, framework Vite, output `dist`.
- `vercel.json` rewrites `/*` to `/index.html` so the SPA fallback works on Preview.
- `public/_redirects` is the same SPA fallback for a static host. This project
  does not use it: the host is Vercel Preview, not a production site on Netlify
  or Cloudflare Pages.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on the Vercel project
  for Preview. Do not create a production URL and do not turn on auto-deploy
  from `main`.
- After merge, Leon runs the first Preview deploy and adds that Preview origin
  to Supabase Auth (below).

## Supabase Auth URL Configuration

Leon does this in the Supabase dashboard. Magic-link emails use
`window.location.origin` as `emailRedirectTo`.

1. Dashboard → Authentication → URL Configuration.
2. Keep a Site URL Leon controls. Do not point it at a production app URL from
   this change, because there is no production URL.
3. Redirect URLs allow-list:
   - `http://localhost:5173` (local dev)
   - the Vercel Preview origin, once Leon has deployed it
   - `https://<preview-host>/**` if that project uses preview path wildcards

## Dual-mode

With no Supabase session the app keeps family data and app settings in
`localStorage`. With a session it loads those rows from Supabase and subscribes
to Realtime. Star balances stay derived (earned minus spent) and are never
stored.

## Migration reconciliation (Option A, 13 Oct 2026)

Leon decided Option A on 13 Oct 2026.

On the live Supabase project, migration `20260904115607 stars_goals_creature_rls`
is byte-identical in SQL to the repo file
`supabase/migrations/20260904120000_stars_goals_creature_rls.sql` once comments
are stripped. Only the version stamp and the comments differ.

Keep `supabase/migrations/20260904120000_stars_goals_creature_rls.sql` as it is.
Do not rename it, repair migration history, or re-apply it automatically.

An optional later tidy-up (`supabase migration repair`) needs Leon's explicit
approval of the exact command before anyone runs it. This document does not
authorize a repair command.

## Acceptance checklist

- [ ] Leon has set Preview `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel
- [ ] Leon has run the first Vercel Preview deploy
- [ ] Magic-link redirects back to that Preview origin
- [ ] No production URL and no auto-deploy from `main`
- [ ] PWA installable on iPad (manifest + service worker from `vite-plugin-pwa`)
- [ ] Live migration history left as-is (Option A); no repair unless Leon approves the exact command
