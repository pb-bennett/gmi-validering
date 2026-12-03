# GMI Validator 2.0: final automated release regression verification

| | |
| --- | --- |
| Date | 2026-12-03 |
| Tested commit | `31f540ffe32a11105e013281e874718bef555b26` (`31f540f docs(release): align public documentation with v2 capabilities`), branch `feature/photo-workspace` |
| Starting status | Clean tracked tree; the six known unrelated untracked report entries only |
| Testing level | **Full regression** (pre-release verification): full serial Node suite, fresh Turbopack production build, complete browser suite, full lint |
| Outcome | **No genuine application regressions.** The browser suite found 3 failures, all in test code: 2 outdated expectations left behind by approved styling decisions and 1 test-harness viewport leak. Corrected in one focused cycle, test files only; every corrected file passes in a targeted rerun. No application code changed. Nothing committed or pushed |

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

Context reports: `20261203-152626-v2-batch4-u10-styling-closure.md`, `20261203-193602-v2-appinfo-release-introduction-corrections-completion.md`, `20261203-201557-v2-readme-public-docs-review.md`.

## 1. Results

| Check | Command and environment | Result |
| --- | --- | --- |
| Node regression | `node --test --test-concurrency=1 "tests/*.test.mjs"` in the working tree at `31f540f` (no browser variables set), Node v24.19.0 | **2713 tests: 2528 pass, 0 fail, 185 skipped, 0 todo, 0 cancelled** (174 s, exit 0) |
| Production build | Task-owned `git clone --shared` of `31f540f`, detached, with a real robocopy copy of the installed `node_modules` (no junction); plain `npm run build` | «▲ Next.js 16.4.5 (Turbopack)», «✓ Compiled successfully in 22.8s», exit 0, no warnings. No Webpack build |
| Browser regression, full run | `next start -p 52510 -H 127.0.0.1` on that build; `PHOTO_UI_URL=http://127.0.0.1:52510 node --test --test-concurrency=1` on all 88 browser files (every test file that reads `PHOTO_UI_URL`/`PHOTO_DEV_UI_URL` or drives Chrome itself, including `*Ui`, `photoDialogLayout`, `*Browser`, `chromeHarness`, `terrainPhotoGml`), headless Chrome, serial, run from the clone | **548 tests: 534 pass, 3 fail, 11 skipped, 0 todo, 0 cancelled** (825 s, exit 1) |
| Reproduction | Each failing file rerun alone, same server | All 3 failures reproduce deterministically |
| Targeted reruns after correction | Same server and build, each corrected file | `photoDialogLayout` **1/1 pass**; `gmiPhotoPlacementsUi` **1/1 pass**; `shellAnalysisCorrectnessUi` **11/11 pass** |
| Browser, effective after correction | Full run plus targeted reruns (not a second complete run) | **548 tests: 537 pass, 0 fail, 11 skipped, 0 todo** |
| Lint | `npm run lint` (`eslint .`) in the working tree, including the corrected tests | **0 errors, 8 warnings**, all pre-existing `react-hooks` warnings in application source (`Viewer3D`, `FileUpload`, `LayerDataTable`, `MapInner` ×3, `StatsModal`, `ValidationV2FieldDetailContent`); the same "zero errors and eight warnings" baseline recorded earlier. None in test files |
| Corrected files without a server | `node --test` on the 3 corrected files, no `PHOTO_UI_URL` | 13 tests, 13 skipped (load cleanly; skip as designed) |
| Whitespace | `git diff --check` | Clean |

### 1.1 Skips (none silently excluded)

| Run | Skipped | Attribution |
| --- | --- | --- |
| Node | 185 | **171** browser-gated tests (no `PHOTO_UI_URL` in the Node run), every one of which ran in the browser run (matched by name). **14** private-corpus or reference-folder tests: 5 `GMI_EDIT_CORPUS` (Rettinger reference/production/M2 corpus, dry-run performance, hyperlink removal), 5 `PHOTO_GML_FIXTURE` (private GML/photo time and direction corpus), 3 `GMI_PHOTO_CORPUS`/`GMI_PHOTO_EKENES` (real corpus, Ekenesstokken, production adapter/ledger), 1 contractor structural comparator (reference folder unavailable; its synthetic checks still run) |
| Browser | 11 | **10** private corpus (G01/G04 spatial, 148-photo append/import, hub and real-app Gemini package paths, manual placement, production FOTO UI, real FOTO workspace, EXIF orientation). **1** `photoDialogDevUi`, which needs a `next dev` server (`PHOTO_DEV_UI_URL`) and cannot run against a production build. The same 11 as in earlier full runs |

Total private-corpus/reference skips: 24 (14 Node, 10 browser). Synthetic automation does not replace real-file acceptance for those paths.

## 2. Failures and classification

| # | Test | Classification | Evidence | Correction |
| --- | --- | --- | --- | --- |
| 1 | `photoDialogLayout`: «rendered FOTO dialog retains accepted desktop geometry…» | **Outdated test expectation** | The shared helper `tests/helpers/photoDialogLayout.mjs` still expected the pre-Batch-2 frame, `min(94vw, 1500px)` × `94vh`. At 1920×1080 the importer measured 1600 × 993.6 px, exactly the approved Large-tier `--gmi-wizard-wide-*` frame (`min(1600px, 100vw − 2·max(24px, 4vw))` × `min(1040px, 100dvh − 2·max(16px, 4dvh))`), which `designTokensContract` («wizard frames: two fixed-height sizes…», Batch 2 D5/U3) requires for `.photo-collection-dialog`. The helper was not updated when the frame tokens were adopted | The expected frame is now derived from the approved wide-frame token formulas per tier (Standard `min(1440, vw−32)` × `min(900, vh−32)`; Large as above; ≤700 px unchanged `vw−16` × `vh−16`). Tolerance (±2 px), centring, bounds, grid, 42/58 pane split, narrow stacking and the half-width negative control are unchanged. Passes at all 6 viewports × 4 modes |
| 2 | `gmiPhotoPlacementsUi`: «GMI point placements: two checkpoints…» timed out waiting for `[data-edit-count]` after dragging the selected marker | **Test-harness defect** exposing the **accepted U10 below-minimum limitation** | A wizard-overflow check loops over 1366×768 and 1024×620 and never restores the viewport, so all later workspace steps ran at 1024×620, below the 1280×720 minimum. Instrumented (scratch copy, clone only): narrow-map layout (map x 380–644, command bar y 160–412.8); the selected Kum B marker sat at x 504–534, y 438–468, below the bar but under the «Bilder på kartet» card: `elementFromPoint` at its centre returned an `LI` inside `SECTION.photo-map-display-card[aria-label="Bilder på kartet"]`, so the drag never reached the marker and no edit was staged. This is the narrow-map card overlap that U10 §5.6 predicted and accepted as a known limitation at 701–1150 px (now observed in a suite run for the first time). Not reproduced at supported sizes | After the overflow loop, the test returns to the harness's own 1366×768 window. The 1024×620 overflow assertion is kept. The full test then passes, including drag, direction, save, recheck and removal |
| 3 | `shellAnalysisCorrectnessUi` F-03: Profilanalyse «Innstillinger» keeps the analysed layer | **Outdated test expectation** | The no-Z card now reads «SP ID: 1 160mm FEIL»: the approved V04 change (consolidated repair, `7a7a6e6`) moved the explanatory message off the card into the focusable status badge's shared tooltip (`data-profile-message`). V04 updated `layerAnalysisUi` but not this assertion, which still searched card text for «Mangler Z». `incline.js` still produces «Mangler Z-koordinater på ett eller flere punkter» | The assertion now reads the finding from the row's focusable status badge (`tabIndex 0`, `data-profile-message` matching «Mangler Z»), the idiom V04 adopted in `layerAnalysisUi`; same scope (Alfa rows after each requirement change). 11/11 pass |

No genuine application regressions, environmental failures or flaky results were found. No assertion was weakened: corrections 1 and 3 assert the approved current contract with unchanged tolerances, and correction 2 keeps every assertion and moves only the incidental viewport back to a supported size.

## 3. Changed files

Test code only (uncommitted):

- `tests/helpers/photoDialogLayout.mjs`: expected frame derived from the approved wide wizard tokens (also used by the private-corpus suites `photoSpatialUi`, `photoWorkspaceUi` and `photoAppendDuplicatesUi`, which were skipped and are therefore not re-verified)
- `tests/gmiPhotoPlacementsUi.test.mjs`: restore 1366×768 after the 1024×620 overflow check
- `tests/shellAnalysisCorrectnessUi.test.mjs`: F-03 reads the missing-Z finding from the status badge

Documentation: this report. No application source, fixtures, hashes, dependencies or configuration changed. Scratch probe copies existed only in the task-owned clone and were deleted.

## 4. Deviations and environment notes

- The build clone did not receive the working tree's `.env.local`, deliberately: with hosted Supabase settings the browser suite would send test tracking traffic to the hosted service. The build therefore ran without hosted secrets or `NEXT_PUBLIC_CARTO_BASEMAP_KEY` (tracking uses its local fallback; the Stats map raster key is absent). Hosted configuration verification is out of scope and handled separately.
- The Node suite ran in parallel with the clone preparation and the 31 s build; it passed in full, so contention had no effect.
- After the corrections, only the three affected files were rerun (one focused repair cycle), not the complete 88-file browser suite.

## 5. Remaining verification gaps

- 24 private-corpus/reference tests (§1.1) did not run; real-file acceptance remains manual.
- `photoDialogDevUi` (dev-server-only check) did not run.
- Headless Chrome only, emulated viewports; no Firefox/Safari or real OS-scaling checks.
- The browser suite was not rerun in full after the three test corrections (targeted reruns only).
- `gmiPhotoPlacementsUi` failure was not checked against a baseline build from before `ba4fc2e` (O4b correction). The probe shows the accepted narrow-map overlap; whether the earlier pan rule avoided it in this exact sequence is unverified and not needed for classification.
- Manual Vercel Preview acceptance (scheduled 4 December), security and hosted configuration verification are separate.
- Recorded limitation, unchanged and not a release blocker: at viewport widths 701–1150 px a selected photo can land under the «Bilder på kartet» card (U10 §5.6). This run gives the first concrete in-suite observation (1024×620). The minimum supported viewport remains 1280×720.

## 6. Release readiness (automated testing perspective)

From the automated testing perspective, `31f540f` is **ready for version activation**: Node 2528/2528 executed tests pass, the Turbopack production build is clean, every executed browser test passes after test-only corrections (537/537), and lint has no errors. Before release the three uncommitted test corrections should be reviewed and committed, so that the committed suite matches this result. Remaining acceptance depends on the manual Vercel Preview session, the separate security and hosted configuration checks, and private-corpus/real-file acceptance.

## 7. Logs and task-owned resources

All under `C:\Users\furr_\AppData\Local\Temp\gmi-v2-release-regression\` (outside the repository):

- `logs\node-full.log` (with `node-start.txt`, `node-exit.txt`, `node-skip-names.txt`, `node-skips-not-in-browser.txt`)
- `logs\build.log` (`build-start.txt`, `build-exit.txt`), `logs\clone.log`, `logs\robocopy-node_modules.log`
- `logs\server.log`; `logs\browser-full.log` and `logs\browser-full.junit.xml` (`browser-start.txt`, `browser-exit.txt`, `browser-names.txt`)
- `logs\rerun1-*.log` (reproductions), `logs\probe-placements*.log`, `logs\probe-f03.log` (diagnostics), `logs\rerun2-*.log` (targeted reruns after correction)
- `logs\lint.log`
- `clone\` (build clone at `31f540f` with the three corrected test files) and `browser-files-candidates.txt` (the 88 browser files)

The `next start` server (port 52510, PID 12156) was stopped; the port is free and no headless Chrome processes remain.

## 8. Git status and publication

Tracked changes: the three test files in §3. Untracked: this report plus the six pre-existing unrelated entries, preserved. No commit, push, version activation or deployment.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
