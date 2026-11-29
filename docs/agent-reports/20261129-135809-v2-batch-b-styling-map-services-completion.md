# GMI Validator 2.0 Batch B completion

Implemented the final styling, Karttjenester and design standards batch on `feature/photo-workspace` at `98dd7233993d6cde9341c184639631d6805a2329`. The accepted Batch A labels and S2 table interaction remain in effect.

## Changes

- **Validation colours.** The shared SJEKK tokens now use `#854d0e` text, `#fffbeb` backing, yellow-700 icons and compact counts, yellow-200 borders and an amber-500 dot. FEIL and OK retain their red and green token families. Validator details, contextual cells, Rettinger findings and warnings, export review, FOTO notices and shell analysis surfaces consume the shared palette. Map prompts keep opaque backing over basemap imagery. Existing severity keys and outcome calculations were preserved.
- **Contrast and analysis.** Topplok has severity-toned counts and result labels, with cyan-soft selected controls and explicit `aria-pressed`. Høydekontroll uses shared success and error tokens. Checked and active table rows use the muted text token for formerly subtle content, with the accepted fills, pinned geometry, map highlight and T3 behaviour preserved.
- **Karttjenester.** A 30×30 px Phosphor Regular connection button sits between Zoom and «Inspiser data», with the shared tooltip and focus recipe. The anchored disclosure opens above the trigger, supports normal Tab order and dismisses on outside click, Escape or focus leaving. Escape returns focus to the trigger. Activation focuses the durable trigger before the existing dialog opens, so each modal retains its normal initial focus and restores to Karttjenester. WFS shows «Konfigurert», «Tilkoblet» or «Krever tilgang» from the existing saved connection and session. WMS keeps its add action when unconfigured and its gear, edit and removal path when configured. Existing layer-card management, requests and credential handling are preserved.
- **Polish.** Rettinger tabs have hover feedback and the selection summary can shrink so its actions fit at laptop widths. The FOTO exclusion link uses compact 12 px text. Kontroll and the transfer receipt have modestly larger text, with the unselected-reference sentence omitted at zero. Ordinary WMS and upload-warning graphics and the FOTO import warning glyph use Phosphor Regular icons. Redundant native titles were removed from named close controls.
- **Standards.** Root `AGENTS.md` now records the shipped palette, interactive and native accent, forward/final/risk hierarchy, segmented controls, accepted darker turquoise S2 active state, T3, keyboard and layout contracts, Norwegian terms, modal patterns and shared control sizes.

## Verification

Expanded targeted verification used real production builds, loopback servers and synthetic fixtures. A preliminary isolated build exposed obsolete colour assertions and provided the two layout captures in `%TEMP%/gmi-batch-b-20261129-135031/screenshots/`. Contextual-cell checks now compare computed opaque fills to the corresponding severity tokens. S2 fill, state, geometry and hover assertions remain in place. The final isolated build was refreshed after the last token and opaque-map-prompt refinements. Full release regression suites were outside scope.

- **Build:** `npm run build -- --webpack` passed on Next.js 16.1.6. The final output is in `%TEMP%/gmi-batch-b-final-20261129-135556`. All 378 copied source files and both public files matched the working tree byte-for-byte. The build reported the existing Browserslist age warning.
- **Node and Chrome component tests:** **158 passed, 0 failed, 0 skipped.** Ran `node --test --test-concurrency=1 --test-reporter=tap` on `appInfoUiContract`, `gmiEditValidationPolish`, `validationV2FieldDataPresentation`, `objectTableInspection`, `validationV2WorkspaceInspector`, `geminiWorkflowUi`, `mapPaneToolbar`, `photoDeliveryPlanning`, `photoHyperlinkReview`, `photoHyperlinkReviewSave`, `statsUiContract`, `validationV2RuleCountsBrowser`, `geminiWorkflowBrowser` and `geminiPopupBrowser` under `tests/` with the `.test.mjs` suffix. The integrated WFS harness exercised connected state, the existing connection form and authenticated workflow, focus return and WMS management entry.
- **Production Chrome:** **88 passed, 0 failed, 0 skipped.** Ran `node --test --test-concurrency=1 --test-reporter=tap` with `PHOTO_UI_URL=http://127.0.0.1:59226` on `shellAccessibilityUi`, `shellAnalysisCorrectnessUi`, `gmiBatchInspectionHighlightUi`, `gmiValidatorSelectionUi`, `gmiCheckboxSoftFocusUi`, `gmiR4UxPolishUi`, `validatorDataTableSlice3Ui`, `layerDataTableGeometryUi`, `layerAnalysisUi`, `deliveryWizardUi`, `photoHyperlinkReviewWritableUi`, `photoImportWizardUi` and `photoLoadedGmiUi` under `tests/` with the `.test.mjs` suffix. The service tests exercised real browser focus and dismissals, saved WFS setup, WMS capabilities, configured management and removal. Both task-owned servers were stopped after testing.
- **Computed contrast:** Topplok counts measured **6.94:1** for «0 mangler LOK» and **6.67:1** for «1 uten eier». At both laptop widths, active-row missing text measured **5.18:1** and checked-row subtle text measured **6.76:1**. Validator compact SJEKK measured **4.93:1** on white and **4.71:1** on the soft surface in the component harness.
- **Layout:** Representative Karttjenester captures at 1280×720 and 1366×768 confirmed the anchored panel and control order. Browser checks verified hit targets, same-height and same-radius bottom buttons, menu placement, focus paths and one-line Rettinger selection actions at both sizes.
- **Lint:** Scoped `npx --no-install eslint <changed JS/MJS files>` reported **10 errors and 2 warnings**. HEAD checks on the same files reproduced the findings. DataDisplayModal and InclineAnalysisModal have existing React Compiler and effect errors. StandardsInfoModal has existing unescaped quote errors. LayerDataTable and Validator field detail have the existing TanStack Compiler and dependency warnings. The final shell test also passed a standalone lint rerun.
- **Git:** `git diff --check` passed with LF-to-CRLF notices. The index stayed empty and HEAD remained `98dd723`. The three existing untracked investigation reports, audit report and all 11 audit screenshots were preserved. The only new untracked files are the Karttjenester component and this report. Preserved report prefixes are `20261125-081855`, `20261125-122023`, `20261128-165647` and `20261128-235629`, including the audit's screenshot directory.

## Deferred and release acceptance

Broader legacy SVG/glyph replacement, the positioning disclosure glyph, a general dialog/typography overhaul and speculative P3 work remain deferred. The browser tests used synthetic data and mocked capabilities/tiles and WFS responses, so real-service Preview acceptance and final release regression remain pending.

1. At 1280×720 and 1366×768, open Karttjenester on the main map and from a workspace. Check hover and keyboard focus, both choices, outside dismissal, Escape return and focus in each dialog. With test accounts, verify WFS connected/saved states and WMS configure, update and remove.
2. In Validator, Rettinger, Topplok, Høydekontroll and delivery Kontroll, compare FEIL, SJEKK and OK side by side, including compact counts, tooltips and the map prompt against a dark basemap. Switch Topplok results and zoom to an item.
3. Check Rettinger toolbar reachability, checkbox independence, click/Enter active toggles, sticky cells and T3. Preview and stage a synthetic edit through the existing gates.
4. In FOTO, check the exclusion action and hyperlink Kontroll/receipt at both sizes. Confirm the zero-count message is absent and nonzero counts still render. Check focus and scrolling with a longer list.

## Exact file inventory

- Modified `AGENTS.md`
- Modified `src/app/globals.css`
- Modified `src/app/page.js`
- Modified `src/components/AppInfoModal.js`
- Modified `src/components/DataDisplayModal.js`
- Removed `src/components/gemini-wfs/GeminiConnectionButton.js`
- Modified `src/components/gemini-wfs/GeminiConnectionModal.js`
- Modified `src/components/gmi-edit/gmiEdit.css`
- Modified `src/components/InclineAnalysisModal.js`
- Modified `src/components/LayerDataTable.js`
- Modified `src/components/LayerPanel.js`
- Added `src/components/MapServicesControl.js`
- Modified `src/components/MapView.js`
- Modified `src/components/photos/photoExportWizard.css`
- Modified `src/components/photos/photoHyperlinkReview.css`
- Modified `src/components/photos/PhotoHyperlinkReviewDialog.js`
- Modified `src/components/photos/PhotoImportReviewStep.js`
- Modified `src/components/photos/photoWorkspace.css`
- Modified `src/components/StandardsInfoModal.js`
- Modified `src/components/validation-v2/ValidationV2ErrorBoundary.js`
- Modified `src/components/validation-v2/ValidationV2FieldDetailContent.js`
- Modified `src/components/validation-v2/ValidationV2FieldInspector.js`
- Modified `src/components/validation-v2/ValidationV2Workspace.js`
- Modified `src/components/WmsLayerModal.js`
- Modified `src/components/ZValidationModal.js`
- Modified `src/lib/validation-v2/fieldDataPresentation.js`
- Modified `tests/appInfoUiContract.test.mjs`
- Modified `tests/browser/geminiWorkflowApp.js`
- Modified `tests/geminiPopupBrowser.test.mjs`
- Modified `tests/geminiWorkflowBrowser.test.mjs`
- Modified `tests/geminiWorkflowUi.test.mjs`
- Modified `tests/gmiBatchInspectionHighlightUi.test.mjs`
- Modified `tests/gmiEditValidationPolish.test.mjs`
- Modified `tests/gmiR4UxPolishUi.test.mjs`
- Modified `tests/helpers/layerTableStateAssertions.mjs`
- Modified `tests/objectTableInspection.test.mjs`
- Modified `tests/photoLoadedGmiUi.test.mjs`
- Modified `tests/shellAccessibilityUi.test.mjs`
- Modified `tests/validationV2FieldDataPresentation.test.mjs`
- Modified `tests/validationV2RuleCountsBrowser.test.mjs`
