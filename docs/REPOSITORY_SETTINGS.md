# Repository Metadata and Owner Settings

**Repository:** https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library  
**Recommended description:** Personal movies and TV series tracker with watchlists, seasons, episodes and progress.  
**Visibility:** **Public (observed via GitHub API on 18 November 2026)**. It was private on creation, but later visibility was changed outside this PR. This session has not changed visibility or edited repository settings. Owner should confirm whether public is intentional before connecting any private data.  
**Default branch:** master.  
**Topics:** movies, tv-series, watchlist, react, typescript, personal-library.  
**Homepage URL:** use `https://taiyous-movies-tv-library.pages.dev/` **only after Cloudflare confirms a successful deployment**. Otherwise leave blank.

These metadata values are proposed here because the connected GitHub integration cannot edit repository settings/descriptions directly. The owner can paste them in **GitHub → Repository → Settings → General → Description / Website / Topics**.

Recommended protections: require PR before merging when appropriate; require passing typecheck/test/build once CI is green; disable unreviewed force-push and branch deletion; use least-privilege `GITHUB_TOKEN`; keep secret scanning and dependency alerts enabled. Do not disable protections to mask regressions.

PR #2 was merged with a reviewed npm lockfile, `npm ci`, unit/browser/build checks and a production-dependency audit. Owner-approved **Cloudflare Pages public synthetic demo** uses Git-linked automatic deployment from `master`; this is not an approved real-data release. No paid API tokens or private production data are configured.
