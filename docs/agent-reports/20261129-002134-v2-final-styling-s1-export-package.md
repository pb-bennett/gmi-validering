# GMI Validator 2.0 — S1 export package tree and confirmation

Completed on `feature/photo-workspace` at `b092090`. Scope follows the approved audit §§4A, 4C, 9/S1 and 13, including D5. [Styling audit](20261128-235629-v2-final-styling-ux-audit.md)

## Changes

| File | Outcome |
| --- | --- |
| `src/components/delivery/DeliveryInventory.js` | Renders the existing inventory root as an open-by-default ZIP disclosure with its filename and file count. The package entries nest beneath it. `Attachments/` starts closed and opens independently. «Utvid alle» opens every node and «Lukk alle» includes the ZIP root. Kun GMI retains its flat file row and omits the tree controls. |
| `src/components/delivery/deliveryWizard.css` | Uses the existing 16px nested-list indentation and compact disclosure treatment. Phosphor Regular carets and the existing focus treatment expose disclosure state. The thumbnail checkbox retains the project teal accent. |
| `src/components/delivery/DeliveryWizard.js` | The existing polite heading announces download initiation once. The package-line filename carries both integration attributes after initiation. Kun GMI uses «Leveranserapporten lastes ned separat.» SHA-256 and the separate warning for a download that could not be recorded remain available. |
| `tests/deliveryWizardUi.test.mjs` | Targets `Attachments` and the root by `data-package-path`. Covers hierarchy, disclosure state, Space and Enter, both bulk actions, the flat Kun GMI row, one confirmation live region on successful recorded downloads, and SHA-256 against the downloaded GMI bytes. |

The diff is confined to the package UI and its browser tests. The planner, inventory model, ZIP writer, attachment paths, source verification, report generation and download state logic are untouched. Existing assertions for ZIP entries and order, exact original attachment bytes, repeated-download byte equality, no-op GMI bytes and stale-source or failed-download safeguards all passed.

## Before and after

The production harness captured 24 S1 screenshots at 1280×720 and 1366×768. After captures are local review artifacts in `%TEMP%\gmi-s1-20261129-001559\screenshots`.

| Surface | Before | After captures |
| --- | --- | --- |
| ZIP hierarchy | The ZIP name was a static line. GML and `Attachments/` shared its indentation. [1280×720 baseline](20261128-235629-v2-final-styling-ux-audit/polish-tree-collapsed-1280x720.png) | `s1-combined-default-1280x720.png` shows the open ZIP and its indented children. `s1-combined-expanded-1366x768.png` shows the nested image and focus ring. `s1-combined-closed-1280x720.png` shows D5 with only the ZIP node visible. |
| Kun GMI | Both bulk controls were shown and the report note mentioned a ZIP. [1366×768 baseline](20261128-235629-v2-final-styling-ux-audit/a4-pakke-gmi-only-1366x768.png) | `s1-gmi-only-default-1280x720.png` shows one flat file and the separate-report note. |
| Confirmation | The heading and a second paragraph repeated the confirmation and filename. [1366×768 baseline](20261128-235629-v2-final-styling-ux-audit/10-export-done-1366x768.png) | `s1-gmi-only-done-1366x768.png` and `s1-combined-done-1280x720.png` show one heading, one filename outside the tree and the SHA-256 line. |

## Verification

Focused regression covered the delivery Node contracts and the five production browser suites in audit §9/S1. The isolated webpack build verified all 378 copied source files against the working tree. The suites ran serially against a task-owned loopback server on port 3427, which was stopped afterward.

**Passed**

- `node --test tests/deliveryWizard.test.mjs tests/deliveryPolish.test.mjs tests/deliveryExclusion.test.mjs tests/deliveryPlan.test.mjs tests/wizardTransactionContract.test.mjs` — 58 passed, 0 failed, 0 skipped.
- `npm run build -- --webpack` — fresh isolated Next.js 16.1.6 production build passed with a Browserslist database-age warning.
- `node --test --test-concurrency=1 --test-reporter=tap tests/deliveryWizardUi.test.mjs tests/photoAcceptanceRenderingUi.test.mjs tests/photoExportWizardUi.test.mjs tests/photoLoadedGmiUi.test.mjs tests/gmiEditWorkspaceUi.test.mjs` — 51 passed, 0 failed, 0 skipped. The four export modes were exercised at both laptop sizes. Chrome automation verified native disclosure keys, ARIA state, computed indentation, thumbnail behavior, the single confirmation live region and download fingerprints.
- `npx --no-install eslint src/components/delivery/DeliveryInventory.js src/components/delivery/DeliveryWizard.js tests/deliveryWizardUi.test.mjs` and `git diff --check` — passed.

**Failed during verification**

- The first run stopped the new tree probe at Enter, and later subtests inherited its wizard state. The probe now sends the same Enter key event and carriage-return text used by the existing keyboard report-download test. The full serial rerun passed with the same production build.

**Not run**

- Full repository Node and browser suites were outside the focused S1 gate.
- Vercel Preview, actual screen-reader speech and a real-delivery archive comparison remain manual acceptance. Automated results used synthetic inputs.

## Manual acceptance on Vercel Preview

1. At 1280×720 and 1366×768, open «Pakke / Last ned» in all four modes. In each ZIP mode, check the root filename and count, the indented entries and the independently closed `Attachments/` folder. Use Tab, Space and Enter on both disclosures, then verify «Lukk alle», «Utvid alle» and «Vis miniatyrbilder».
2. In Kun GMI, verify the flat file row and download the separate report. Start a GMI and a ZIP download with a screen reader and confirm that «Nedlastingen er startet» is announced once per download.
3. Open a real delivery ZIP in an archive tool. Compare its entries, exact paths and extracted file hashes against a baseline from the same reviewed inputs and export settings.

## Git inventory

The index is empty of staged changes. The working tree has the four S1 implementation and test files above plus this untracked report. The four existing status-only files remain `tests/gmiCheckboxSoftFocusUi.test.mjs`, `tests/gmiFieldValueInputUi.test.mjs`, `tests/gmiFieldValueSearchUi.test.mjs` and `tests/gmiTableReviewUi.test.mjs`. The three earlier untracked reports and the audit with its 11 screenshots were preserved. No staging, commit, push, restore, reset, stash or deployment was performed.

## ChatGPT review

Review the ZIP disclosure and D5 behavior, the flat Kun GMI mode, and the single confirmation with both filename attributes. The isolated build, 58 Node checks and 51 production browser checks passed. Preview acceptance remains open.
