# Repository Metadata and Owner Settings

**Repository:** https://github.com/AdityaSreevatsaK/Taiyous-Movies-TV-Library  
**Recommended description:** Private movies and TV series tracker with watchlists, seasons, episodes and ratings.  
**Visibility:** Private (confirmed on creation; only owner may change).  
**Default branch:** master.  
**Topics:** movies, tv-series, watchlist, react, typescript, personal-library.  
**Homepage URL:** leave empty until there is an actual verified deployment.

These metadata values are proposed here because the connected GitHub integration cannot edit repository settings/descriptions directly. The owner can paste them in **GitHub → Repository → Settings → General → Description / Website / Topics**.

Recommended protections: require PR before merging when appropriate; require passing typecheck/test/build once CI is green; disable unreviewed force-push and branch deletion; use least-privilege `GITHUB_TOKEN`; keep secret scanning and dependency alerts enabled. Do not disable protections to mask regressions.

Initial CI uses `npm install` until the first lockfile is generated and committed. After that switch to `npm ci` and lockfile-backed caching. No automatic production deployment, no paid API tokens and no repository releases until owner acceptance.
