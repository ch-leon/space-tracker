# Hosting the Space Tracker PWA (BAK-342)

Static Vite build + SPA fallback. Deploy is Leon-gated (`.agent-loop/risk.yml` outward `deploy`).

## Build

```bash
npm ci
npm run build   # outputs dist/
```

Requires build env (Vite inlines at build time):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Never bake `service_role` into the client.

## Host options

Any of these work; pick one and stick with it.

### Vercel

- Repo root; framework Vite; output `dist`
- `vercel.json` already rewrites `/*` → `/index.html`
- Set the two `VITE_*` env vars for Production (+ Preview if you want magic-link on previews)

### Netlify / Cloudflare Pages

- Publish directory: `dist`
- `public/_redirects` ships the SPA 200 fallback into the build
- Same `VITE_*` build env

## Supabase Auth URL Configuration

After the production URL exists:

1. Dashboard → Authentication → URL Configuration
2. **Site URL** → `https://<your-host>`
3. **Redirect URLs** allow-list:
   - `http://localhost:5173` (dev)
   - `https://<your-host>`
   - `https://<your-host>/**` (and preview URLs if used)

Magic-link emails use `window.location.origin` as `emailRedirectTo`.

## Acceptance checklist

- [ ] HTTPS URL loads the app
- [ ] Magic-link redirects back to the hosted origin
- [ ] PWA installable on iPad (manifest + service worker from `vite-plugin-pwa`)
- [ ] Optional: auto-deploy from `main`
