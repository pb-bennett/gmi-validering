# V2 security-patched release regression

2026-11-30 19:48 CET. The automated release gate remains open at `705aed17bb95dd9b3c49f469a5d0319cc73b3f37` on `feature/photo-workspace`. Production Chromium passed. One Node case failed because I ran the suite from the isolated archive without Git metadata. [Release regression procedure](20261130-184834-v2-final-automated-release-regression.md) · [Security completion](20261130-192316-v2-security-completion.md)

| Full regression | Files | TAP cases | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| Node | 213 | 2,371 | 2,356 | 1 | 14 |
| Production Chromium | 85 | 539 | 528 | 0 | 11 |

Both suites recorded zero cancellations and zero TODOs. The Chromium row uses the executed delivery wizard cases in place of the separately retained launch error.

- **Passed.** `npm.cmd ci --no-audit --no-fund` installed 477 packages in a tracked archive of HEAD. `npm.cmd audit --omit=dev --json` exited 0 with zero production findings across all severities. The installed tree matched the patched resolutions in the security report. Runtime checks loaded Next.js 16.4.5, React and React DOM 19.2.9, and sharp 0.35.5 with libvips 8.18.7. The run used Windows 11 build 26100, Node 24.19.0, npm 11.14.1 and Chrome 158.0.8127.37.
- **Passed with warnings.** Default `npm.cmd run build` used Turbopack and generated all routes. Browserslist reported stale `caniuse-lite` data. Turbopack emitted one warning at the dynamic filesystem read in `/api/stats`. The local route trace contains 1,757 entries, including 862 under `docs/` and 388 under `tests/`. Hosted function packaging remains unverified. [Stats route](../../src/app/api/stats/route.js#L48)
- **Passed.** `npm.cmd run lint -- --format json --output-file ../eslint.json` checked 710 files with zero errors and eight warnings at the same locations and rules as the baseline. `git diff --check`, `git diff --cached --check`, `git diff --check 705aed1^ 705aed1`, and the report's link and whitespace checks passed.
- **Failed.** `gmiEditCorpus.test.mjs` stopped at `git check-attr` with “not a git repository.” That assertion did not reach the EOL or hash comparisons. The remaining Node cases had no failures, including the new tracking health coverage. The Node suite was run once. [Git fixture assertion](../../tests/gmiEditCorpus.test.mjs#L95)
- **Skipped.** Node skipped 13 opt-in private or real-fixture cases and one unavailable contractor comparator. Chromium skipped ten opt-in private or real-fixture cases and one development-only case. Real-file download and reimport, recipient read-back, hosted acceptance, and representative performance and memory remain outside this run.

## Delivery wizard filename evidence

The initial diagnostic launch failed before Node loaded the file because I passed a bare Windows path to `--import`. After the other 84 files finished and the first server stopped, the authorized single-file launch used a file URL and passed 18/18. The temporary preload enabled Chrome download events and logged the rendered name and directory changes without editing application or test files.

All four synthetic GMI revisions completed at the exact names rendered by the wizard and suggested by Chrome. The completed downloads each contained 512 bytes, and the existing filename, byte and reimport assertions passed. The previously observed timeout did not recur. Its cause remains unverified. [Filename regression case](../../tests/deliveryWizardUi.test.mjs#L412) · [Prior timeout investigation](20261130-185717-v2-delivery-wizard-filename-download-blocker.md)

## Procedure and local evidence

Used the tracked top-level test inventory from the established procedure. Ran Node once as a group and Chromium files serially, using `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit`. Production browser cases used `PHOTO_UI_URL` against the fresh build via `next start -H 127.0.0.1` on ports 58399 and 49952. Standalone cases used their own harnesses. Both production server processes exited.

Local logs are under `%TEMP%/gmi-v2-705aed1-20261130-193204/`. They include `npm-ci.log`, `audit-prod.json`, `npm-tree.log`, `build.log`, `lint.log`, `eslint.json`, `node.tap`, the inventories, and `browser-results.json` with per-file TAP. The authorized launch and download diagnostics are under `delivery-single/`, including `browser/deliveryWizardUi.tap` and `delivery-downloads.jsonl`. The original launch error remains in `browser/deliveryWizardUi.tap` at the root of the log folder.

The tracked worktree and index stayed clean, and existing untracked reports were preserved. This report is the only new repository file. No successful suites were repeated. No application code, tests, dependencies or Git refs changed. Nothing was staged, committed, pushed or deployed.
