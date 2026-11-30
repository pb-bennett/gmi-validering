# C2 verification completion

2026-11-30 14:01 CET. Branch `feature/photo-workspace`, HEAD `a49eb0d` (unchanged). This run verifies the C2 working tree described in `20261130-135222-foto-validator-effective-proposal-c2-status.md`. The implementation was preserved. Changes in this run are limited to three test assertions. Nothing was staged, committed or pushed.

## Testing level

Expanded. The run covered lint, the diff check, a fresh production build and the four directly affected production browser suites. The full Node and browser regression suites were deliberately omitted per task scope and remain with C3. The 197 targeted Node tests from the previous run were not rerun because no source changed.

## Commands and results

| Check | Result |
|---|---|
| `npx --no-install eslint` on all changed JS/MJS files plus `photoGmiCorrectionView.mjs` | 0 errors, 1 known warning (TanStack `useReactTable` React Compiler compatibility, `LayerDataTable.js:743`) |
| `git diff --check` (tracked) + trailing-whitespace scan of the new untracked file | Clean |
| `npm.cmd run build -- --webpack` (isolated copy under `%TEMP%/gmi-c2-20261130`, sources re-synced) | Passed |
| `deliveryWizardUi` (production, `next start -p 3123`) | First run 15/18, after fix **18/18** |
| `photoExportReturnUi` | First run 21/22, after fix **22/22** |
| `photoHyperlinkReviewWritableUi` | **8/8** |
| `gmiEditValidationUi` | **8/8** |

No tests were skipped. The server started for this run was stopped afterwards.

## Failures and repair (one cycle)

All failures were stale test expectations that conflicted with the C2 contract. No product defects were found.

- **`deliveryWizardUi`, M10 subtests "changed attachment bytes…" and "closing during packaging…".** Both subtests open export without choosing a mode and then expect the Samlet `Last ned ZIP` with JPEG reads. The approved default (`DeliveryWizard.js:141`) now picks Kun GMI when there are field corrections and no applicable FOTO choices. That is the state the preceding subtest leaves behind. The fix chooses `combined` explicitly, as the preceding subtest already does. The M10 parent failure was the roll-up of these two subtests.
- **`photoExportReturnUi`, "wizard → hub → wizard", line 171.** The test still expected label `Nord`. Line 154 had already been updated to the C2 rule that closing export discards uncommitted settings (`''`), and the test sets no label afterwards. The expectation now asserts `''`. Format and CRS persistence through the hub are still asserted by the preceding lines.

Safety and byte assertions were not weakened.

## Laptop-size readiness check

I inspected screenshots from this run's production build at 1280×720 and 1366×768:
- `a4-kontroll-blocked`: FEIL/SJEKK panels and disabled Neste
- `a4-kontroll-gmi-only`: Kun GMI ready
- `m10-split-review-1366x768`: Delvis/Delt with "1 feltretting utelates (uttrykkelig valgt)"

The footer stayed reachable in every case, with one primary action and no clipping or overlap. Status colours follow the validation palette.

## Remaining risks and manual acceptance

- Validator-side readiness UI (FOTO scope choice and the blocked-readiness pointer to FOTO) is covered by the passing `gmiEditValidationUi` behaviour. No dedicated laptop-size screenshot was captured for it, so a manual check at 1280×720 is recommended.
- Full regression, large-survey performance and real-file acceptance of the revised C2 workflow remain C3 items.

## Changed files in this run

- `tests/deliveryWizardUi.test.mjs`: explicit `combined` choice in two M10 subtests
- `tests/photoExportReturnUi.test.mjs`: line 171 expectation
- This report
