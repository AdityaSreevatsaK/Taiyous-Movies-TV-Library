# Cloudflare Pages browser demo (fictional fixtures only)

> **Historical setup (18 November 2026).** This original fictional public demo was superseded by the live owner-authenticated tracker. Fictional fixtures are now dev-only at `/__demo`; do not follow the old deployment/acceptance instructions. See [current operations](OPERATIONS.md) and [release evidence](RELEASE_CANDIDATE.md).


## Scope and expected site
**Project:** `taiyous-movies-tv-library` on Cloudflare Pages
**Expected origin:** https://taiyous-movies-tv-library.pages.dev/

This address is a **target, not proof of a working deployment**. Only report live availability after Cloudflare shows deployment **Success** and the browser loads it. The currently supported interface is a seven-item *fictional* movie/TV tracker with memory-only changes that **reset on refresh**. It has no video uploads, video playback, remote metadata, private records, login, persistent progress or streaming.

## One-time GitHub connection and build settings
Create a **new Cloudflare Pages project** linked to `AdityaSreevatsaK/Taiyous-Movies-TV-Library`. Do not connect to the Novel Library's existing Pages project or reuse its secrets.

| Cloudflare field | Value |
| --- | --- |
| Project name | `taiyous-movies-tv-library` |
| Git provider/repository | GitHub / `AdityaSreevatsaK/Taiyous-Movies-TV-Library` |
| Production branch | `master` |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | repository root (leave advanced path blank) |
| Environment variable | `NODE_VERSION` = `22` |

No extra build command, Wrangler deploy command, `wrangler.toml`, service token, GitHub Actions deploy workflow or `VITE_*` credential is needed for this **static** application. Cloudflare installs dependencies from the committed npm lockfile. The build invokes `tsc --noEmit && vite build` from `package.json`.

**Important:** Once connected, Cloudflare Pages Git integration **automatically publishes commits to `master`**; preview deployments may also be created from feature branches. GitHub Actions CI still runs tests, but Cloudflare deployment is a **separate gate**. Do not claim it waits for or is protected by CI unless Cloudflare branch/build controls are explicitly configured and verified. Avoid pushing sensitive functionality or real data to the public site.

## Security and privacy
- Only the seven synthetic catalogue fixtures are shipped as public assets; all local progress is volatile in-memory state.
- `public/_headers` is copied into `dist/_headers` and applies baseline security headers, including a restrictive static-demo Content Security Policy. Adding future remote metadata, cover images, provider APIs or sign-in will require deliberate CSP/rights/security review and tests.
- Never commit account tokens, private metadata, history, movie files, image copyrights or secrets into the public repository or into `VITE_*` variables.
- The app is independent of the Novel Library's OAuth session and private Hugging Face dataset.
- For future private functionality, introduce a deliberately reviewed Cloudflare Pages Functions/auth/data architecture. A public Pages URL is **not** authorisation.

## Verification
Before merge the Node 22 GitHub CI runs `npm ci`, production dependency audit, typecheck, 26 unit tests, Vite build, bundle budget, and `node scripts/check-cloudflare-build.mjs`. The Chromium job also checks 8 browser behaviours including mobile and desktop layouts and demo outbound requests.

After Cloudflare deploys, verify:
1. The dashboard reports a successful deployment from the expected `master` SHA.
2. Open the `pages.dev` origin in an incognito tab and on your phone. Refresh the site and confirm the catalogue loads again; individual selections currently have no deep-link routes.
3. Confirm search, film watched toggle, TV seasons/specials and reset-on-refresh work; no login or film file upload should appear.
4. Inspect failed builds or missing CSS/JS as needed. Vite's base is `/` for this Pages origin, **not** the former GitHub repository subpath.
5. Do not treat passing CI as proof of this public deployment or full accessibility/security validation.

## Rollback and support
Cloudflare dashboard > Workers & Pages > project > Deployments: review the failed/successful deployment and select a known good deployment for rollback (if available). Because Git integration automatically deploys `master`, fix/revert an offending commit to avoid a later redeployment of bad code. You can disable automatic deployments under Pages branch controls if required. Cloudflare dashboard access is owner-controlled and is not assumed accessible to GitHub tools.

The former GitHub Pages manual workflow was removed. Do not enable GitHub Pages for this repository.

## Later expansion
Real watchlists need decisions on metadata rights/licensing, authenticated private storage, revision-safe updates, backup/restore and opt-in offline cache. User-supplied **titles and notes** are not the same as serving or storing copyrighted video files. Video playback requires separately authorised rights, storage and security design.
