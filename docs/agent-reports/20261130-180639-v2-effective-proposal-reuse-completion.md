# V2 effective proposal reuse

2026-11-30 18:06:39 CET. Branch `feature/photo-workspace`, starting HEAD `de6fad5be285bfb835979f11503c64621d7699fc`. [C3b baseline and manual acceptance checklist](20261130-173641-v2-c3b-release-acceptance-preparation.md)

## Outcome

FOTO, Validator, Rettinger and the table share the pending operation or verified proposal for the same live survey handle, immutable editing session, FOTO scope and relevant committed export settings. A module can leave and return to the same proof. FOTO and registry publications invalidate changed bases even between consumers. Dormant observers defer new preflight until a consumer returns. Changed scope, accepted data or relevant readiness settings invalidate issued proofs permanently. Removal drops the retained proof and detaches the observer. The page hooks also clear local state when their survey or session changes.

The proposal compares settings consumed by the selected GML work. Package naming, other photo layers’ export settings, Gemini CRS and context, and GML settings for an exclusions-only proposal trigger no new preflight. Superseded work stops at cooperative checkpoints. A file read already in progress can finish. Samlet still builds its own reviewable plan and independently verifies the source and attachments for download.

The reported wizard failure came from reading the layer-open button immediately after closing FOTO. The test now waits for that button before it reads the layer ID. Both binding paths, scope changes and downloaded payload assertions remain in place.

Implementation and coverage are in [the shared observer](../../src/lib/delivery/effectiveGmiProposal.mjs), [editing registry](../../src/lib/gmi-edit/editSessions.mjs), [page](../../src/app/page.js), [proposal hook](../../src/components/validation-v2/useEffectiveGmiProposal.js), [delivery preflight](../../src/lib/delivery/deliveryPlan.mjs), [photo preflight](../../src/lib/photos/export/photoExportPlan.mjs), [proposal tests](../../tests/effectiveGmiProposal.test.mjs) and [wizard test](../../tests/deliveryWizardUi.test.mjs).

## Before and after

Reused the C3b probes and synthetic inputs. The Node baseline was rerun on the archived HEAD. The Chrome baseline comes from the recorded C3b production run. The same Chrome version and production fixture were used for the comparison. The updated probes assert zero reads on switches and remounts and zero follow-on reads after releasing a superseded operation.

| Workload | Before | After |
| --- | --- | --- |
| Node remount, 5,000 points / 50 photos | 75 reads per visit, 532 ms median | 0 reads, 6.25 ms median |
| Node remount, 12,000 points / 200 photos | 300 reads per visit, 1,525 ms median | 0 reads, 18.66 ms median |
| Node paused stale read, released after latest proof | 74 / 299 follow-on reads | 0 / 0 follow-on reads |
| Chrome first Validator Foreslått selection after FOTO | 49 reads, 8.82 s to coordinated status | 0 reads, 8.60 s |
| Chrome three Validator revisits | 49 / 49 / 97 reads, 3.12–3.34 s to coordinated status | 0 / 0 / 0 reads, 172–221 ms |
| Chrome three FOTO revisits and one Rettinger visit | 49 / 49 / 97 and 49 reads | 0 / 0 / 0 and 0 reads |

All eight unchanged production switches had zero new attachment reads. Real saved FOTO changes still ran preflight and read 49, 48 and 49 attachments in Chrome. Each Node stale-work case published exactly one verified result from the latest operation and preserved the original bytes. Production timing includes navigation and Validator execution. The initial Validator visit still took 8.60 s. The updated Node run overlapped the build, so cold-work timing was not used as an acceptance criterion.

## Verification and Git

Expanded targeted verification for the shared workflow.

- **Passed.** `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on `effectiveGmiProposal`, `deliveryPlan`, `photoHyperlinkTransferExport`, `photoExportPlan`, `gmiEditSessions` and `wizardTransactionContract`. 93 passed.
- **Passed.** `npx.cmd --no-install eslint` on the eight changed JS/MJS files and `git diff --check`.
- **Passed.** One isolated `npm.cmd run build -- --webpack`, with the existing Browserslist advisory. The production probe passed. Serial Chrome tests using `PHOTO_UI_URL` passed 37/37 across `photoHyperlinkReviewWritableUi` (8), `gmiEditValidationUi` (8), `deliveryWizardUi` (18) and `photoHyperlinkReviewUi` (3).
- **Passed.** The final page-hook state cleanup followed the production build. The single follow-up cycle used lint and the same Chrome probe against `next dev --webpack`. All eight unchanged switches again had zero reads. The timing table uses the production run.
- **Failed or skipped.** None in the targeted runs.
- **Omitted.** Full regression, real-file download/reimport and recipient acceptance, hosted acceptance and memory profiling. The manual C3b checklist remains open.

Evidence is under `%TEMP%/gmi-c3b-reuse-20261130/`. The pre-existing `AGENTS.md` edits and reports were preserved. Nothing was staged, committed, pushed or deployed.
