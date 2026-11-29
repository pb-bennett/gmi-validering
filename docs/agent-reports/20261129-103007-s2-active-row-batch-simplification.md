# S2 active-row interaction and batch inspector follow-up

Implemented on `feature/photo-workspace` at `362e228`. This applies the newly approved active-row model in place of the D2 proposal from the [styling audit](20261128-235629-v2-final-styling-ux-audit.md). It builds on the [S2 close-path fix](20261129-092257-s2-batch-inspection-highlight.md).

## State and presentation

- Ordinary and Validator inspection tables toggle the shared `ui.highlightedFeatureId` through row click or Enter. Rettinger uses its existing object request path. In batch mode the request toggles activation and skips the individual editor. In individual Rettinger it still opens or retains the real editor through the existing draft guard. Explicit row activation releases the transient table-hover map highlight so a second click can visibly deactivate the map object even with the pointer still on the row.
- Checkbox membership stays in the editing selection. Batch checkbox changes leave the active feature alone. Individual T3 soft focus still lets a check focus a clean editor, retains the active object on uncheck, and preserves dirty inputs. Zoom and empty-map clicks use the existing feature highlight paths.
- Batch inspection keeps only a ref to the feature ID it highlighted for close-time cleanup. Closing clears that ID when it still matches the active feature and preserves a different current ID. As in S2, an independent interaction that highlights the exact same feature is indistinguishable by ID.
- Selection-only fill stays cyan-soft. Active fill takes precedence for checked and unchecked rows. It mixes 80% cyan-soft with 20% interactive teal, using the same fill on sticky and ordinary cells. The leading inset, `aria-current`, checkbox and keyboard outline remain independent cues. The darker surface uses the project muted text colour for subtle values and the project text colour for proposed values. Validator status cells retain their validation palette.
- The batch object-details subsection was presentation-only. The table still exposes current and proposed values, per-object outcomes and findings. The batch preview retains its proposal, detailed dataset findings, and all staging and confirmation gates.

## Files and verification

Application changes are in `src/components/LayerDataTable.js`, `src/app/globals.css`, `src/components/gmi-edit/{GmiEditWorkspace.js,GmiBatchInspector.js,gmiEdit.css}` and `src/lib/gmiEditView.mjs`.

Expanded `tests/gmiBatchInspectionHighlightUi.test.mjs` and `tests/gmiValidatorSelectionUi.test.mjs` to cover the active toggle, all four row states, sticky opacity and position during horizontal scroll, active-text contrast, selection counts, table/map synchronization, keyboard input and batch-close ownership. Updated `tests/helpers/layerTableStateAssertions.mjs` for the approved fills. Updated preview assertions in `tests/gmiBatchInspectorUi.test.mjs` to exercise the proposal in the table, with the existing exact-change and approval checks retained. Updated the affected source and intent checks in `tests/{gmiBatchInspector,gmiCheckboxSoftFocus,gmiRettingerSidebar}.test.mjs`. The batch-only part of `tests/gmiCheckboxSoftFocusUi.test.mjs` had to change because it waited for the removed subsection. It now checks accepted membership, an unchanged highlight and an intact draft. Its individual-editor assertions and the other three protected test files were preserved.

- Passed: `npm run build -- --webpack` in a fresh isolated copy. The six copied application files matched the working tree. Next.js emitted a Browserslist database-age warning.
- Passed: `node --test --test-concurrency=1` against the final local production server with these 13 explicit test files under `tests/`: `gmiBatchInspectionHighlightUi`, `gmiBatchInspectorUi`, `gmiCheckboxSoftFocusUi`, `gmiEditWorkspaceUi`, `gmiIndividualSelectionUi`, `gmiS5FocusContinuityUi`, `gmiTableReviewUi`, `gmiValidatorSelectionHandoffUi`, `gmiValidatorSelectionUi`, `layerDataTableGeometryUi`, `layerDataTableKeyboardUi`, `layerTableRevealUi` and `validatorDataTableSlice3Ui` (73 passed, 0 failed, 0 skipped). All task-owned servers were stopped.
- Passed: `node --test --test-reporter=tap` with `tests/{gmiBatchInspector,gmiCheckboxSoftFocus,gmiEditSelection,gmiIndividualSelection,gmiRettingerSidebar,gmiValidatorSelectionHandoff,objectTableInspection,validatorDataTableSlice3}.test.mjs` supplied as eight explicit paths (61 passed, 0 failed, 0 skipped).
- Passed: `npx --no-install eslint` for every changed JS/MJS file and `git diff --check`. Lint reported one TanStack React Compiler warning, reproduced against the HEAD version of `LayerDataTable.js`. Git emitted line-ending warnings.
- Inspected the screened active-checked and active-unchecked rows after horizontal scrolling at both 1280×720 and 1366×768. The sticky cells carried the row fill and the keyboard hint fit on one line. Screenshots are under `%TEMP%/gmi-s2-follow-up-20261129-102059-verified/screenshots/`.

Earlier runs exposed obsolete source assertions, browser fixture setup failures and a wrapping keyboard hint. Those were corrected and the final targeted runs passed. Full repository regression was outside scope. Browser coverage used synthetic inputs. Real-file Vercel Preview acceptance remains pending.

## Manual acceptance on Vercel Preview

1. On a Preview containing the follow-up, load a real GMI at 1280×720 and 1366×768. In the ordinary Data Table and a Validator inspection, click a row twice and then activate a different row. Check the map and table together. Repeat using Enter on the grid.
2. Hand off a selection to Rettinger or open «Rediger valgte» from a checked selection. Switch to «Filtrert visning» and inspect checked and unchecked rows while horizontally scrolled. Check the four fills, the leading bar, checkbox state, selection count and readable preview values. Toggle the active row and check/uncheck another object.
3. Preview an edit that covers only the checked rows and inspect Status, Endring and Funn after activation. Check that confirmation and staging still follow the existing flow. Close the batch while it owns the active feature. Repeat after using «Zoom til» on a different row and confirm the new highlight survives until an empty-map click.
4. In the individual editor, check and uncheck the displayed object. Confirm soft focus is retained and a draft still triggers the existing navigation guard.

The index stayed empty. No stage, commit, push, reset, restore or stash was performed. The existing reports and audit screenshots were preserved.
