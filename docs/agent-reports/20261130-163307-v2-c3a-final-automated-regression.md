# GMI Validator 2.0 C3a final automated regression

2026-11-30 16:33:07 CET. Full regression on the home PC (Windows 11 build 26100, Node 24.19.0, npm 11.14.1, Next.js 16.1.6 and Chrome 158.0.8127.37). Branch `feature/photo-workspace`, HEAD `122c595329e0303ba25360c25bd78e41025060e7`. **The automated release gate did not pass.**

| Check | Files | Total | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full Node regression | 212 | 2,364 | 2,348 | 2 | 14 |
| Full production Chromium regression | 85 | 539 | 510 | 18 | 11 |

Both runs reported zero cancellations and zero TODOs. The browser count includes four parent failure records that summarize failed subtests. Six browser files recorded failures. Every file produced a TAP summary.

- **Production build passed.** `npm.cmd run build -- --webpack` compiled and generated all routes from an isolated tracked snapshot. The sole build advisory was stale Browserslist data. The build and browser run used approved execution for the configured Roboto download and local Chrome DevTools connections. The loopback Next.js server used a free port and was stopped after the run.
- **Repository-wide lint passed.** `npm.cmd run lint -- --format json --output-file <eslint.json>` checked 709 files with zero errors and eight warnings. Seven are `react-hooks/exhaustive-deps` and one is the TanStack `react-hooks/incompatible-library` warning. Their files and rules match the [R2 warning inventory](20261130-100001-v2-r2-regression-completion.md).
- **Diff checks passed.** `git diff --check` and `git diff --cached --check` were clean. The tracked worktree and index stayed clean. All existing untracked reports and directories were preserved. This report is the only repository addition. No application code, tests or Git refs were changed, and nothing was staged, committed, pushed or deployed.

## Failure evidence

| Suite | TAP failures | Observed result |
| --- | ---: | --- |
| `validationV2GmiV32Batch2Completion` | 1 | F07 history/date matrix returned `CHECK` where the assertion expected `FAIL`. |
| `validationV2WorkspaceInspector` | 1 | The bottom-dock regex expects a prop-free `LayerDataTable` tag. The logged source includes `deliveryLayerId` and `effective` props. |
| `gmiValidatorEditingUi` | 8 | The control-date/exact-handoff subtest observed `false` where it expected `true`. Six later subtests encountered missing DOM elements or controls. Includes the parent failure. |
| `gmiValidatorSelectionUi` | 2 | The unreadable-source explanation did not match the expected `kunne ikke leses` condition before the deadline. Includes the parent failure. |
| `photoAcceptanceRenderingUi` | 1 | Standard export showed that export can proceed without a usable date and that the result would fall outside the schema. The assertion expected wording that requires a date before export. |
| `photoExportWizardUi` | 1 | The retained format identifier was `gemini-legacy2019`, with `legacy2019` expected. |
| `photoHyperlinkReviewUi` | 2 | The combined dialog-copy assertion for accepted non-GMI placement and a non-GMI delivery choice was false. Includes the parent failure. |
| `photoLoadedGmiUi` | 4 | Readiness returned `null` with `blocked` expected. The bulk action showed three selected images with one expected. The retained format was `gemini-legacy2019`, with `legacy2019` expected. Includes the parent failure. |

The four [C2 verification suites](20261130-140122-foto-validator-effective-proposal-c2-verification.md) passed within the browser sweep. `deliveryWizardUi` passed 18/18, `photoExportReturnUi` 22/22, and `photoHyperlinkReviewWritableUi` and `gmiEditValidationUi` each passed 8/8. The failure findings above come from the recorded assertions. Root-cause investigation, fixes and reruns were outside C3a scope.

## Procedure and remaining release work

Used the R2 inventory convention for tracked top-level `tests/*.test.mjs`. Browser files reference `openTestChrome`, `PHOTO_UI_URL` or `PHOTO_DEV_UI_URL`. Ran the complementary Node group in one invocation with `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit <files>`. Ran the browser files individually with the same flags, serially against `next start -H 127.0.0.1 -p 52442` via `PHOTO_UI_URL`. Standalone cases used their own harnesses. The Node skips were five optional GMI edit cases, three GMI-photo/placement cases, five PHOTO GML cases and one unavailable contractor reference comparator. Browser skips were ten optional private/real FOTO fixture cases and one development-only case.

Local artifacts are under `%TEMP%/gmi-c3a-20261130-161742/`, including `node.tap`, `node-files.txt`, `browser-files.txt`, `browser-results.json`, per-file `browser/*.tap`, `build.log`, `server.log`, `lint.log` and `eslint.json`.

The eight failing files need review before automated release sign-off. Representative performance measurement, real-file and hosted acceptance, AGENTS.md continuity updates and documentation review remain separate work. The synthetic run establishes local behavior only.
