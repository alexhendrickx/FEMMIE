## What and why

<!-- One or two lines. Link the spec or decision (docs/DECISIONS.md). -->

## Ship checklist

A box that does not apply says "n/a: <why>". Nothing merges with an open box.

- [ ] Acceptance criteria met, each with a test; repo `check` green in CI.
- [ ] Review: Opus reviewer for money, auth, tenant, schema, security, sync; else self-review against the reference.
- [ ] QA: flow driven end to end (Maestro) on local or test data; screenshots or steps in the PR.
- [ ] Lever: risky or user-visible change sits behind a flag or kill switch, default off in production; how to switch it.
- [ ] Measure: the event or metric that shows it works (and, once there is traffic, the experiment); where to read it. No health data in events.
- [ ] Production ready: env vars and migrations listed, migration reversible or backed up, no secrets in diff.
- [ ] Rollback: how to undo (flag off, revert, previous build promoted).
- [ ] Docs: CODEMAP Building blocks, TODO.md, DECISIONS.md if a hard-to-undo choice.
- [ ] After merge: release path (internal, owner test, external), watch errors and crashes for 24 h.
- [ ] Privacy: no readable health data or PII reaches storage, network or a log unencrypted.
