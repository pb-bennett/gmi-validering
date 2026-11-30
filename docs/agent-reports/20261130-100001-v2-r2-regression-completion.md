# GMI Validator 2.0 R2 regression completion

2026-11-30, Europe/Oslo. The local technical regression passed after the corrections below. Hosted acceptance is still open.

## Baseline

Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `c8acfed9da4c3d9c5afc5c99f69327ddff2734e7`. The worktree and index were clean at entry. The baseline includes the [FOTO line-to-GML correction](20261130-092701-foto-line-gml-transfer-completion.md).

Full regression on Windows build 26300 with Node 24.19.0, npm 11.17.0, Next.js 16.1.6, ESLint 9.39.2 and Chrome 158.0.8127.88. A tracked snapshot with the scoped working changes and installed dependencies provided an isolated build directory. Test fixtures were synthetic. Private datasets and production Gemini connections were excluded.

The [R2 suspension evidence](20261130-091609-v2-r2-regression-suspended.md) and its temporary Node, ESLint and browser logs were available. The resumed browser run first attempted the 63 outstanding files, then reran the 22 completed files against the new build.

## Changes

| Files | Correction |
| --- | --- |
| `tests/dataInspectorStacking.test.mjs` | Retained the stacking assertion by checking the statistics trigger class and its fixed position and z-index in CSS. |
| `tests/validationV2GmiA6.test.mjs`, `tests/validationV2GmiA81ResultsWorkflow.test.mjs` | Updated five assertions to the approved visible `OK` label. Internal `PASS`, failure precedence, zero-applicable and suppressed results remain covered. |
| `tests/photoDialogLayout.test.mjs`, `tests/photoPositioningUi.test.mjs`, `tests/photoLoadedGmiUi.test.mjs` | Updated the specific close control, selected «Nytt» tab and heading, and the placed-photo, metadata, marker and archive counts for a valid pipe midpoint. The loaded-GMI test identifies the exact line photo inside the generated standard GML and checks its coordinates. The two known Node FOTO expectations were already corrected by `c8acfed`. |
| `package.json`, `tests/photoDirection.test.mjs`, `src/components/StandardsInfoModal.js` | Replaced the obsolete lint command with `eslint .`, renamed a local test variable, and escaped JSX quotes with the same rendered text. |
| `src/components/3D/Scene3D.js`, `src/components/TerrainFetcher.js` | Declared the 3D filter callback dependencies, allowing memoization to follow the real inputs. Left the profile-marker calculation to normal rendering and compiler optimization. Named the terrain queue callback so its retry timers can call it directly with the existing delay and closure. |
| `src/components/DataDisplayModal.js`, `src/components/InclineAnalysisModal.js`, `src/components/MapPaneToolbar.js`, `src/components/StatsModal.js`, `src/components/DevDiagnosticsPanel.js` | Moved local state resets to their owner transitions, kept the shared profile-hover reset, and tied toolbar closing and focus to a cancellable animation frame. Kept terrain request cancellation and refreshed diagnostics with the existing polling and reset actions. |

The memoization and effect findings were compiler and lifecycle issues with possible stale or extra work. The audit established no data or export defect from them. The quote and test variable corrections were mechanical. No lint rules were suppressed.

## Verification

| Check | Passed | Failed | Skipped | Timed out |
| --- | ---: | ---: | ---: | ---: |
| Complete Node run, 211 files | 2,334 | 0 | 14 | 0 |
| Complete tracked Chromium coverage, 85 files, latest result for each file | 527 | 0 | 11 | 0 |
| Supplemental Chromium probes | 5 | 0 | 0 | 0 |

- **Node command.** `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit <211 files>`. The full inventory is the top-level `tests/*.test.mjs` set outside the browser harness group. The final TAP totals also record zero cancellations. The 14 skips were five GMI editing corpus checks, three GMI-photo or placement corpus checks, five PHOTO GML corpus checks and one contractor structural comparator. They require `GMI_EDIT_CORPUS`, `GMI_PHOTO_CORPUS`, `GMI_PHOTO_EKENES`, `PHOTO_GML_FIXTURE` or the opted-out reference directory.
- **Browser commands.** `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p <free-port>`, then `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit <file>` for every file using `openTestChrome`, `PHOTO_UI_URL` or `PHOTO_DEV_UI_URL`. Application suites used `PHOTO_UI_URL`. Standalone Gemini, Validator count, XML and harness fixtures used their local servers or pages. The 11 skips were ten optional private/real FOTO fixture cases and the development-only `photoDialogDevUi` case. Production and dedicated retry servers were stopped.
- **Production build and static checks.** Fresh `npm.cmd run build` compiled and generated all routes. Next emitted an outdated Browserslist advisory. `npm.cmd run lint -- --format json --output-file <eslint-release.json>` exited zero across 705 files with zero errors and eight warnings. `git diff --check` passed.
- **Delivery and security.** Node and browser checks covered the source-preserving GMI patch, the calculated midpoint in the downloaded GML, retained links and original attachment bytes, FOTO naming and ordering, multiple GMI layers, Rettinger and Validator handoffs, session loss and GML profiles. WFS/WMS tests exercised the policy, synthetic service client, WMS setup and removal, and the local routes returned sanitized responses with `no-store` to invalid requests. No external Gemini acceptance follows from these checks.
- **UI probes.** Verified WebGL draws after synthetic GMI import and return to the map, Testmodus diagnostics open/reset/reopen, and AppInfo keyboard navigation, focus restoration and one-time acknowledgement. Reviewed the pipe ZIP, FOTO rename and AppInfo screenshots from the 1280×720 and 1366×768 runs. The running catalog stays on 1.2.0 and the history excludes the prepared 2.0 entry.

### Initial failures and retries

| Check | Initial result and diagnosis | Latest result |
| --- | --- | --- |
| Tracked Chromium sweep | 517 passed, four failed, 11 skipped. FOTO layout waited for the old close name. Loaded GMI had two TAP failures, one assertion and its parent, because its counts excluded the now-placed pipe occurrence. Photo positioning waited for pre-2.0 «Nytt» copy. | Corrected contracts and isolated reruns passed. The loaded-GMI retry also exposed a new assertion using Gemini's backslash link format for standard GML. The final assertion parses the standard GML and verifies its forward-slash link and midpoint on the same feature. |
| Supplemental AppInfo | One failure expected an `aria-label` on a heading named by its text. The fresh-profile observation and local route checks passed in the initial run. | Three passed after correcting the temporary heading assertion. |
| Chrome and fixture infrastructure | The earlier suspension recorded a sandbox Chrome startup timeout. The resumed run used approved local Chrome execution outside that sandbox. The selector deadlines above occurred after application startup. | Zero harness or fixture-server timeouts in the resumed runs. |

Logs and reproducibility artifacts are in `%TEMP%/gmi-r2-resumed-c8acfed/`. See `node-files.txt`, `browser-files.txt`, `node-final.tap`, `production/results.json`, `browser-final-results.json`, `layout-retry/`, `contract-retry/`, `loaded-gmi-final/`, `eslint-release.json` and `build-final.log`. Initial results and retries are retained separately.

## Release assessment

- **P0 — Release blockers.** None confirmed in local verification.
- **P1 — Must resolve before release.** No unresolved application failure or core regression-test defect in the applicable local suites. Hosted and real-data acceptance below is still required for release sign-off.
- **P2 — Non-blocking.** Eight pre-existing ESLint warnings remain. The local fresh Chrome profile opened «Nytt» and acknowledged 1.2.0, while the helper with empty storage opens «Om». The earlier [AppInfo comparison](20261129-183612-v2-release-introduction-completion.md) documented the same browser behavior before the editorial change. Check it on Preview as part of the announcement acceptance. The Browserslist and Node mixed-module notices are tooling advisories.

All eight warnings match the earlier audit. Two additional Scene3D dependency warnings from that audit were resolved by the callback changes.

| Location | Rule | Assessment |
| --- | --- | --- |
| `src/components/3D/Viewer3D.js:122:6` | `react-hooks/exhaustive-deps` | `mapUpdateNonce` invalidates a memo that reads the layer store imperatively. Keep the trigger until the subscription can be verified. |
| `src/components/FileUpload.js:370:5` | `react-hooks/exhaustive-deps` | Missing `detectFormat`. It uses its arguments and has no changing component inputs. Import coverage passed. |
| `src/components/LayerDataTable.js:728:17` | `react-hooks/incompatible-library` | TanStack Table opts out of React Compiler memoization for this caller. Table keyboard and selection coverage passed. |
| `src/components/MapInner.js:1198:6` | `react-hooks/exhaustive-deps` | Missing `paintOrder`, currently derived from the listed `layerOrder`. Map order and visibility coverage passed. |
| `src/components/MapInner.js:1213:6` | `react-hooks/exhaustive-deps` | Missing `layerOrder`, currently tracked indirectly through the derived `paintOrder`. |
| `src/components/MapInner.js:2554:6` | `react-hooks/exhaustive-deps` | WMS refresh tracks individual configuration fields. Synthetic refresh succeeded. Hosted WMS remains a release check. |
| `src/components/StatsModal.js:369:5` | `react-hooks/exhaustive-deps` | Redundant `availableKommuner` chart dependency. The shell test exercised the municipality selector. |
| `src/components/validation-v2/ValidationV2FieldDetailContent.js:265:6` | `react-hooks/exhaustive-deps` | `fieldDataRetry` intentionally invalidates the summary memo. Keep the explicit retry behavior. |

## Outstanding hosted and manual acceptance

1. On Vercel Preview, confirm build identity, keyboard and layout at 1280×720 and 1366×768, first-visit versus returning-user AppInfo, surviving acknowledgement across reload, and version history. Verify the intended announcement behavior again at release activation.
2. Import representative authorized survey and photo data on Preview. Inspect collection naming and ordering, midpoint provenance, and the transferred photo's GML record and remaining GMI links. Import the resulting ZIP in the target recipient application and compare original file hashes.
3. Use designated nonproduction Gemini endpoints and disposable credentials. For WFS, confirm explicit map extent, the automatic extent for new eligible layers, disconnect and reload state, and the expected upstream request. For WMS, verify layer discovery and tiles from a normal service address and supported GetCapabilities link, restoration and removal, and invalid address rejection. Repeat the Redux DevTools stub check.
4. Inspect Preview requests during synthetic import and delivery and confirm local file handling. Check the ordinary upload aggregate, suppression in Testmodus and the synthetic Street View destination. Review Vercel and Gemini logging, redaction and retention for proxy URLs, headers, credentials and request bodies with the responsible operators. Check environment-specific statistics, analytics and contact settings against the public disclosures. [R1b security and privacy verification](20261129-200654-v2-r1b-privacy-security-completion.md)

Complete the hosted acceptance before release sign-off. The LLM-friendly **brukerveiledning** is scheduled for 2.1. The changes and this report remain local. The index and Git refs stayed intact, and the release metadata was left at its existing version.
