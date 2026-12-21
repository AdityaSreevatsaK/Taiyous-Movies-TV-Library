## Purpose and scope
Describe expected behaviour, affected modules and owner-authorised scope. Identify related issues/PRs and compatibility impact.

## Validation
- [ ] Locked install, typecheck, unit/integration, build, bundle and static checks
- [ ] Both Chromium suites and relevant desktop/mobile/keyboard/visual evidence
- [ ] Full and production dependency audit; redacted secret scan
- [ ] Exact combined head passing; no test suppression or performance budget relaxation without approval

## Security and data
- [ ] No real personal records, credentials, backups, untrusted provider URLs or sibling repo edits
- [ ] Preserve owner authentication, revision guards, transient metadata and recovery
- [ ] Migration/rollback and operator-only actions stated where relevant

## Documentation and release
- [ ] Canonical docs, ADR/contract changes, changelog and relevant agent guidance updated
- [ ] Historical notes labelled, no speculative release claims
- [ ] Review Actions artefact/cache retention and duplicate executions; retain required evidence and report actual cleanup separately from estimates
- [ ] Record PR SHA, CI and post-merge live verification separately; state remaining owner acceptance
