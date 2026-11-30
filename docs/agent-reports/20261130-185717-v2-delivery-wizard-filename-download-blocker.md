# V2 delivery wizard filename download timeout

2026-11-30 18:57:17 CET. Focused investigation at `fd8dc094f59e5bcb9892cfb5debb2adaf9af29b9` on `feature/photo-workspace`. The timeout did not reproduce in either production check. **The original cause remains unverified and the automated release blocker remains open.** [Final regression report](20261130-184834-v2-final-automated-release-regression.md#release-blockers)

## Evidence

- The original TAP reached the wizard's `done` state and read the reviewed filename `20261130-1835-Syntetisk M10_rev01.gmi` before polling for that exact path. The wizard marks initiation after calling the browser handoff. The original log has no Chrome download events or directory listing, so it cannot distinguish a missing or cancelled handoff from an unexpected on-disk path or a late write. [Test download wait](../../tests/deliveryWizardUi.test.mjs#L420) · [Application handoff](../../src/lib/delivery/deliveryWizard.mjs#L273)
- In the instrumented rerun, the full affected suite passed **18/18**. Chrome reported completed downloads at the expected paths for all four filename-editor revisions. Each was 512 bytes. All existing filename, revision, download, reimport and byte-equality assertions ran.
- In the single controlled follow-up, the filename case passed **1/1**. The first review used the 18:56 prefix and the download clicked after 18:57. The reviewed filename, Chrome's suggested filename and the saved filename matched. All four revisions completed and passed byte verification. This rules out a minute change between review and download as a sufficient trigger in the reproduced workflow.

The successful checks found no filename mismatch or application defect. The original log cannot establish test timing or browser download handling as the cause. No repair or timeout change was justified.

## Verification and Git

- **Passed.** The affected suite and the single focused follow-up both used `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` against the existing production build from the release regression. Only the follow-up used `--test-name-pattern '^filename editor:'`. Diagnostics were added to temporary copies. Both loopback servers stopped.
- **Passed.** `npx.cmd --no-install eslint tests/deliveryWizardUi.test.mjs` returned zero errors and warnings. `git diff --check`, `git diff --cached --check`, and report whitespace and links passed.
- **Omitted.** Full regression, production rebuild and manual acceptance. Application code, tests and timeout settings were unchanged. The index and tracked worktree stayed clean. Existing reports and untracked files were preserved. Only this report was added. Nothing was staged, committed or pushed.

The original TAP is under `%TEMP%/gmi-v2-final-20261130-183351/browser/`. Diagnostic TAP, result, server and lint logs are under `%TEMP%/gmi-delivery-download-20261130-185504/`.
