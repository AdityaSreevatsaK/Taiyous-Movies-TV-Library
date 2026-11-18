# Optional browser preview for Taiyou's Movies & TV Library

## What is published
A **public**, unauthenticated **demo only**, containing seven deliberately fictional films and TV series, CSS-generated placeholder artwork and no personally identifiable information. You can search/filter and mark movie/TV episodes watched. **Everything resets when you refresh.** This is not production, personal catalogue storage, a video player or an upload interface.

## One-time setup you may need to do (repository owner)
The connected GitHub integration does not expose Pages settings, so this setup cannot be assumed to be completed. In [repository Settings](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/settings/pages):
1. Go to **Pages** under **Code and automation**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Save, if prompted.

Then open [Actions](https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library/actions), select **Publish synthetic GitHub Pages demo (manual)**, choose the `master` branch and click **Run workflow**. The workflow only runs when manually dispatched; it does **not** automatically deploy with CI or pushes to master.

After GitHub Pages completes successfully, its expected repository-site address is:

`https://adityasreevatsak.github.io/Taiyous-Movies-TV-Library/`

**Do not treat this address as live until the workflow provides a successful deployment URL.** You can view your actual deployed link under the successful workflow's `github-pages` environment or the repository's Pages settings.

## Validation and safety
The workflow uses Node.js 22 with `npm ci`, a production-dependency high/critical audit, typechecking, 26 synthetic unit tests, a Vite production build using `--base=/Taiyous-Movies-TV-Library/`, an asset size check and `scripts/check-preview-path.mjs`. It uploads only `dist/` and does not contact movie databases, video providers, the novel dataset or any private backend.

The existing CI additionally runs 8 Chromium smoke tests, including 320/375/390/768/1280px layout widths, isolated film/TV tracking and absence of outbound requests. Preview publication does not imply successful end-to-end testing of the live Pages URL.

Avoid importing personal viewing history, uploads, copyrighted videos, licensed artwork or credentials into this demo. Pages is public even though there is no real authentication.

## Local preview without a Pages site
On Windows PowerShell or another Node.js 22 shell:

```powershell
git clone https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library.git
cd Taiyous-Movies-TV-Library
npm ci
npm run dev
```

Open the URL Vite prints, normally `http://127.0.0.1:5173`. No secrets or cloud accounts are needed.

## Real content later
A real watchlist requires owner decisions on a metadata source and its copyright/artwork terms, secure per-app authentication, private storage, backups and revision-safe updates (see `docs/adr/006-private-media-data-provider-and-sync.md`). Adding **movie/TV titles** with permitted metadata is planned; uploading and streaming **video files** is specifically not implemented and needs a separate rights/storage/security review.

## Rollback and clean-up
To stop publication, disable Pages via repository Settings (owner action). This does not delete source code or private data (none are in the demo). To change the preview, first review the source in `master`, then manually rerun the workflow. A failed GitHub Pages publish should not be reported as a live website.
