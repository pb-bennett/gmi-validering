# S2 batch inspection highlight cleanup

Implemented S2 on `feature/photo-workspace` at `5bafa9d` per [audit §4E and §9](20261128-235629-v2-final-styling-ux-audit.md). The unchanged production build reproduced the stale active row after «Lukk objektdetaljer» at 1280×720 and 1366×768. The inspected row was already unchecked and the original two objects remained selected.

## State transitions

In `src/components/gmi-edit/GmiEditWorkspace.js`, batch inspection saves the target in `batchInspected` and writes its geometry/layer/source-index ID to `ui.highlightedFeatureId`. The table uses that value for `aria-current` and the active-row fill. The map uses it for the active feature stroke. The two original close paths removed the inspected target without updating the shared ID.

Both explicit close paths now use one cleanup callback. It derives the same feature ID from the inspected target and reads the current store value at close time. A match clears the shared highlight. An absent target or a different current ID leaves the highlight in place. The callback then clears the inspected details. Closing the entire inspector also closes the batch panel through the existing draft guard. Selection membership and styling, individual-editor T3 soft focus, and the Validator handoff paths retain their existing logic.

The store records a feature ID only. Two interactions that highlight the exact same object are therefore indistinguishable. The implementation uses the identity rule approved in §4E, and preserves an active ID belonging to a different object.

## Expanded verification

- Added `tests/gmiBatchInspectionHighlightUi.test.mjs` for both laptop sizes. It covers the original select/inspect/check/uncheck sequence, table and map cleanup through both close paths, exact selection counts and membership, preservation after «Zoom til» changes the active object, and empty-map clearing. Existing assertions were retained.
- Baseline: `node --test --test-concurrency=1 tests/gmiBatchInspectionHighlightUi.test.mjs` failed both cases at the expected stale `aria-current` assertion on the unchanged build.
- Passed: `npm run build -- --webpack` in fresh isolated copies for baseline and fixed sources. The builds emitted a Browserslist database-age warning. The fixed build passed after an automatic fetch retry.
- Passed: `node --test --test-concurrency=1` with `tests/{gmiBatchInspectionHighlightUi,gmiBatchInspectorUi,gmiCheckboxSoftFocusUi,gmiIndividualSelectionUi,gmiS5FocusContinuityUi,gmiTableReviewUi,gmiValidatorSelectionHandoffUi,layerDataTableKeyboardUi}.test.mjs` supplied as eight explicit paths (43 passed, 0 failed, 0 skipped). Both T3 cases passed, including the individual editor's retained active highlight after unchecking and its guarded draft behaviour. The servers used ports 3431 and 3432 and were stopped after testing.
- Passed: `node --test` with `tests/{gmiBatchInspector,gmiCheckboxSoftFocus,gmiEditSelection,gmiIndividualSelection,gmiRettingerSidebar,gmiValidatorSelectionHandoff}.test.mjs` supplied as six explicit paths (33 passed, 0 failed, 0 skipped).
- Passed: `npx --no-install eslint src/components/gmi-edit/GmiEditWorkspace.js tests/gmiBatchInspectionHighlightUi.test.mjs` and `git diff --check`. Git reported line-ending warnings.
- Inspected the open and closed screenshots at both viewport sizes. The active map stroke cleared and the original two selected map casings remained. At 1280×720 the fifth row is partly below the table viewport in the open screenshot. The automation checked its state directly. Screenshots are in `%TEMP%/gmi-s2-20261129-091826-fixed/screenshots/`.

Full repository regression was outside the expanded gate. Verification used synthetic fixtures. Real-file acceptance on a Vercel Preview that includes S2 remains pending.

## Manual Vercel Preview acceptance

1. At 1280×720 and 1366×768, open a real GMI in Rettinger. Check two objects, select «Rediger valgte (2)», then «Filtrert visning». Inspect a third object and check and uncheck it. Confirm the third object is still active while its details remain open.
2. Choose «Lukk objektdetaljer». Confirm the third row loses its active cue and `aria-current` and its active map stroke disappears. Confirm both original checkboxes, the selection count and their selected map casings remain. Reopen details and close the whole batch inspector with the details still open to verify the same cleanup.
3. Inspect a third object again, use «Zoom til» on a different object, and close the details or the batch inspector. Confirm the newer row and map highlight remain active until an empty-map click.

The index was empty. The four prior modified test files and the untracked reports and audit screenshots were preserved. No Git publication or worktree restoration actions were taken.
