# GMI Validator 2.0 final automated release regression

2026-11-30 18:48:34 CET. The automated release gate **failed** at `fd8dc094f59e5bcb9892cfb5debb2adaf9af29b9` on `feature/photo-workspace`. One production Chromium case failed. Full regression ran on Windows 11 build 26100 with Node 24.19.0, npm 11.14.1, Next.js 16.1.6 and Chrome 158.0.8127.37. [C3a regression procedure](20261130-163307-v2-c3a-final-automated-regression.md) · [Effective proposal reuse completion](20261130-180639-v2-effective-proposal-reuse-completion.md)

| Check | Files | TAP cases | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full Node regression | 212 | 2,366 | 2,352 | 0 | 14 |
| Full production Chromium regression | 85 | 539 | 527 | 1 | 11 |

Both suites recorded zero cancellations and zero TODOs. All 85 browser files produced TAP summaries. All eight files that failed in C3a passed in this run.

- **Passed.** Fresh `npm.cmd run build -- --webpack` from an isolated tracked archive of HEAD. Next.js compiled and generated all routes. The build emitted the existing stale Browserslist data advisory.
- **Passed.** Repository-wide `npm.cmd run lint -- --format json --output-file <eslint.json>` checked 709 files with zero errors and eight warnings. The warning files and rules match C3a.
- **Passed.** `git diff --check`, `git diff --cached --check`, and the new report's link and whitespace checks.
- **Skipped.** Node recorded 13 opt-in private/real fixture cases and one unavailable contractor reference comparator. Chromium recorded ten opt-in private/real fixture cases and one development-only case. Real-file download and reimport, recipient and hosted acceptance, and representative performance and memory checks were outside this run.

## Release blockers

- **Production delivery wizard.** The filename editor's synthetic export/reimport case timed out waiting for `20261130-1835-Syntetisk M10_rev01.gmi` in the first revision cycle. The other 17 cases in the file passed. The proposed-delivery reuse report covered an earlier layer-open timing failure in a different case. This run establishes the download timeout. Its cause remains unverified. See `browser/deliveryWizardUi.tap`. [Failing call](../../tests/deliveryWizardUi.test.mjs#L412) · [Download wait](../../tests/deliveryWizardUi.test.mjs#L435)
- **Manual release acceptance remains open.** The established checklist covers real-file ZIP download and reimport, recipient read-back in Gemini VA, coordinated workflows, and keyboard and viewport checks. Hosted acceptance and representative performance verification remain open. [C3b release acceptance checklist](20261130-173641-v2-c3b-release-acceptance-preparation.md#manual-acceptance-checklist) · [Effective proposal reuse verification limits](20261130-180639-v2-effective-proposal-reuse-completion.md#verification-and-git)

## Procedure and evidence

Used the tracked top-level `tests/*.test.mjs` inventory. Ran the Node group once with `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit <files>`. Ran each browser file once with the same flags, serially against `next start -H 127.0.0.1 -p 53627` via `PHOTO_UI_URL`. Standalone cases used their own harnesses. The production server was stopped and its process exit verified.

Verbose local evidence is under `%TEMP%/gmi-v2-final-20261130-183351/`, including `node.tap`, both test inventories, per-file `browser/*.tap`, `browser-results.json`, `build.log`, `server.log`, `lint.log` and `eslint.json`.

The tracked worktree and index stayed clean. All pre-existing untracked reports and directories were preserved. This report is the only repository addition. The recorded failure was left as observed, with no repairs or suite reruns. No application code, tests or Git refs changed. Nothing was staged, committed or pushed.
