# GMI Validator 2.0 Batch A completion

Implemented the approved UI consistency and accessibility changes from audit slices S3, S4 and S7 on `feature/photo-workspace` at `ddcd26f71e6422ec190bd7285c354a5f74b18c76`.

## User-visible changes

- **FOTO.** Standardised the photo layer tooltip, map popup action, workspace name and unplaced-photo guidance on «FOTO». The popup uses the same Phosphor Regular `ImageIcon` as the layer card. The existing layer-card tooltip derives its text from the accessible name.
- **Validator.** The status filter, rule summary, status announcement, field badges, field distribution and field help use «OK». The presentation still uses the internal `Pass` key for state, distribution order and diagnostics. Compact FEIL/SJEKK/OK counts keep their slots and palette.
- **Map and shell.** «Lagmarkering» uses the Phosphor Regular `PaletteIcon` and joins the ruler on the existing 36 px toolbar recipe. Both reuse `PhotoIconButton`. The Lagmarkering tooltip is dismissed while the panel is expanded so a single Escape still closes the panel and restores focus. The WMS settings button uses the shared tooltip hook for both labels and keeps its regular plus/gear icons and modal opener. «Inspiser data» matches the Gemini WFS and WMS button height, type size and radius. «Statistikk» keeps its position and availability, and now uses token-based CSS, shared focus treatment and `ChartBarIcon`.
- **Rettinger and Data Table.** Selected segments use cyan-soft fill, a geometry-neutral teal inset edge and navy text across geometry, original/proposed/changed, selection-only and contextual scope controls. The individual preview uses the existing teal progression treatment. «Legg til retting» retains its navy commitment treatment. The accepted S2 row fill, click/Enter toggle, checkbox independence, map synchronisation and T3 soft focus remain in effect.
- **Accessibility and wording.** Layer visibility controls expose the specific layer name and existing teal accent. Om appen and Statistikk have specific close names. Validator «Vis» and its status dot drop redundant native titles. The 3D loader says «Laster 3D …».

## Verification

Expanded targeted regression covered shared map controls and Data Table state. Browser fixtures were synthetic, with representative captures at 1280×720 and 1366×768.

### Passed

- `npm run build -- --webpack` (Next.js 16.1.6) in `%TEMP%/gmi-batch-a-20261129-110234`, then `next start -H 127.0.0.1 -p 63469`. All 378 source files in the build directory matched the working tree byte-for-byte.
- `node --test --test-reporter=tap --test-concurrency=1` on the following 13 Node files under `tests/` with the `.test.mjs` suffix. **106 passed.** `appInfoUiContract`, `statsUiContract`, `layerHighlightPanel`, `mapPaneToolbar`, `photoMapInteractionSlice2`, `validationV2GmiA7`, `validationV2RulePresentation`, `validationV2FieldDataPresentation`, `validationV2RuleCounts`, `gmiBatchInspector`, `gmiCheckboxSoftFocus`, `gmiRettingerSidebar`, `layerTableRows`.
- The same command included the Chrome component suites `geminiPopupBrowser` (**16 passed**, including the parent) and `validationV2RuleCountsBrowser` (**1 passed** on rerun after its «Vis» locator was updated).
- Production `node --test --test-reporter=tap --test-concurrency=1` with `PHOTO_UI_URL=http://127.0.0.1:63469`, across `shellAccessibilityUi`, `photoMapInteractionSlice2Ui`, `photoWorkspacePass1dUi`, `photoWorkspaceStacksUi`, `rettingerPhotoVisibilityUi`, `mapTeardownUi`, `gmiBatchInspectionHighlightUi`, `gmiValidatorSelectionUi`, `gmiCheckboxSoftFocusUi`, `layerDataTableGeometryUi`, `gmiEditWorkspaceUi` and `validatorDataTableSlice3Ui`. **81 passed, 0 failed, 1 skipped.** This covered S2 row state at both laptop sizes, keyboard and hover tooltips, FOTO popup navigation, the proposed table modes and teal/navy action hierarchy.
- The F-12 viewport probe also passed with `--test-name-pattern=F-12`. Inspected two captures in the build directory's `screenshots/` folder. The synthetic harness stubs basemap tiles. The shared controls were reachable at both sizes and the three bottom-row buttons had equal height, text size and radius. The FOTO suite measured non-overlap with its preview at both sizes.
- `git diff --check` passed. Git reported its LF-to-CRLF notices.

### Findings and remaining coverage

- Scoped `npx --no-install eslint <changed JS/MJS files>` returned **1 error and 7 warnings**, all reproduced using the corresponding HEAD files with `--stdin --stdin-filename`. The error is `react-hooks/set-state-in-effect` at `StatsModal.js:317`. The warnings are TanStack Compiler compatibility, hook dependencies and one unused disable directive across StatsModal, LayerDataTable, MapInner and Validator field detail. The updated rule-count test also passed a standalone lint check.
- Next.js reported the Browserslist database-age warning. Node reported the existing package module-type warning. Earlier test attempts exposed obsolete source selectors and an escaping issue in browser startup selectors. The affected checks were rerun after those test fixes.
- The initial serial production run against isolated copies of `gmiFieldValueInputUi`, `gmiFieldValueSearchUi` and `gmiTableReviewUi`, together with `gmiEditValidationUi`, had **24 passes, 0 failures, 0 skips**. The final maintenance pass verified the three updated working-tree files directly as recorded below.
- The private FOTO/EXIF fixture was unavailable in the synthetic run. The full repository suites and real-file Vercel Preview acceptance remain release checks.

### Final test maintenance

- Updated only the Om appen startup line in each of `tests/gmiFieldValueInputUi.test.mjs`, `tests/gmiFieldValueSearchUi.test.mjs` and `tests/gmiTableReviewUi.test.mjs`. The wait selector now matches `button[aria-label="Lukk Om appen"]` and the click helper uses `Lukk Om appen`. The working-tree files match the earlier tested copies byte-for-byte. Functional assertions and original line endings were preserved.
- Reviewed the complete test content diff against HEAD. Of 78 modified test files, 62 contain only Om appen selector, click-label or source-contract changes. The other 16 contain approved terminology and locator changes or focused UI contracts. The largest diff is `tests/shellAccessibilityUi.test.mjs` (34 additions, 3 removals), which extends existing coverage for laptop sizing, layer visibility, tooltips, focus and Escape. No unrelated edits or unexpected churn were found.
- Reused the verified isolated production build after checking byte equality for all 378 source files, both public files, and the package and build config inputs. Ran `node --test --test-concurrency=1 --test-reporter=tap tests/gmiFieldValueInputUi.test.mjs tests/gmiFieldValueSearchUi.test.mjs tests/gmiTableReviewUi.test.mjs` from the repository against `PHOTO_UI_URL=http://127.0.0.1:54382`. **16 passed, 0 failed, 0 skipped.** The task-owned server was stopped.
- `npx --no-install eslint tests/gmiFieldValueInputUi.test.mjs tests/gmiFieldValueSearchUi.test.mjs tests/gmiTableReviewUi.test.mjs` and `git diff --check` passed. The Node module-type warning and Git line-ending notices remained.

## Remaining Batch B

Golden SJEKK warning tokens, shared status-palette consolidation, Topplok contrast, the AGENTS.md standards revision, broad icon/glyph cleanup, FOTO hyperlink-review design, general modal-radius/typography changes and speculative P3 items remain outside Batch A.

## Combined Vercel Preview acceptance

1. At 1280×720 and 1366×768, load a representative GMI and photo layer. On the main map, in Validator, in Rettinger and in FOTO, check that the ruler, Lagmarkering and adjacent controls remain reachable. Use mouse hover and keyboard focus, open Lagmarkering, press Escape and confirm focus returns. Check that the FOTO preview clears the map controls.
2. Open FOTO from both the layer card and photo popup. Check the Norwegian names, focus indication and existing navigation. Confirm the load indicator when entering 3D.
3. In Validator, filter to «OK», expand a rule and open «Vis». Check the success count, field guidance and distribution labels, and the aligned FEIL/SJEKK/OK presentation.
4. In Rettinger, switch the table segments, scroll pinned cells, toggle row activity by click and Enter, and check/uncheck independently. Confirm the map highlight and T3 soft focus. Preview an individual and a batch edit, then confirm the individual «Legg til retting» remains navy and follows the existing draft and staging gates.
5. At the bottom map toolbar, compare Gemini WFS, WMS and «Inspiser data». Check configured WMS gear focus/tooltip and keyboard open. Check the Statistikk opener, its close name and focus return. Spot-check both layer visibility names and Om appen with a screen reader.

## Git working tree

The 18 application files and 78 test files below are this batch's tracked changes, including the three previously status-only tests now updated for the Om appen close name. Assertions for FOTO, Validator and map controls were retargeted to the approved names and markup. The untracked prerelease, Gemini WFS filtering and legacy workflow investigations, final styling audit and all 11 audit screenshots were preserved. The new untracked file is this completion report. The task-owned server was stopped. The index is empty and HEAD remains `ddcd26f`.

### Exact tracked files modified
- `src/app/globals.css`
- `src/app/page.js`
- `src/components/AppInfoModal.js`
- `src/components/LayerDataTable.js`
- `src/components/LayerHighlightPanel.js`
- `src/components/LayerManager.js`
- `src/components/LayerPanel.js`
- `src/components/MapInner.js`
- `src/components/StatsModal.js`
- `src/components/gmi-edit/gmiEdit.css`
- `src/components/photos/PhotoLayerCard.js`
- `src/components/photos/PhotoMapPopup.js`
- `src/components/photos/PhotoWorkspaceCollection.js`
- `src/components/validation-v2/ValidationV2FieldDetailContent.js`
- `src/components/validation-v2/ValidationV2RuleList.js`
- `src/components/validation-v2/ValidationV2Workspace.js`
- `src/lib/validation-v2/registry/fieldInformation.js`
- `src/lib/validation-v2/resultPresentation.js`
- `tests/appInfoUiContract.test.mjs`
- `tests/deliveryWizardUi.test.mjs`
- `tests/gmiA7ColumnFocusUi.test.mjs`
- `tests/gmiBatchFieldValueInputUi.test.mjs`
- `tests/gmiBatchInspectionHighlightUi.test.mjs`
- `tests/gmiBatchInspectorUi.test.mjs`
- `tests/gmiBatchReplaceClearUi.test.mjs`
- `tests/gmiBatchRiskGateUi.test.mjs`
- `tests/gmiCheckboxSoftFocusUi.test.mjs`
- `tests/gmiEditDraftGuardUi.test.mjs`
- `tests/gmiEditSelectionUi.test.mjs`
- `tests/gmiEditValidationUi.test.mjs`
- `tests/gmiEditWorkspaceUi.test.mjs`
- `tests/gmiFieldValueInputUi.test.mjs`
- `tests/gmiFieldValueSearchUi.test.mjs`
- `tests/gmiIndividualSelectionUi.test.mjs`
- `tests/gmiLayerFiltersUi.test.mjs`
- `tests/gmiLinkedTemaUi.test.mjs`
- `tests/gmiObjectLinkedTemaUi.test.mjs`
- `tests/gmiPhotoAssociationsUi.test.mjs`
- `tests/gmiPhotoPlacementsUi.test.mjs`
- `tests/gmiR4UxPolishUi.test.mjs`
- `tests/gmiRettingerSidebarUi.test.mjs`
- `tests/gmiS5FocusContinuityUi.test.mjs`
- `tests/gmiSelectionProfileUi.test.mjs`
- `tests/gmiTableReviewUi.test.mjs`
- `tests/gmiValidatorEditingUi.test.mjs`
- `tests/gmiValidatorReturnUi.test.mjs`
- `tests/gmiValidatorSelectionHandoffUi.test.mjs`
- `tests/gmiValidatorSelectionUi.test.mjs`
- `tests/helpers/photoWorkspaceFixtures.mjs`
- `tests/layerAnalysisUi.test.mjs`
- `tests/layerDataTableGeometryUi.test.mjs`
- `tests/layerDataTableKeyboardUi.test.mjs`
- `tests/layerHighlightPanel.test.mjs`
- `tests/layerTableRevealUi.test.mjs`
- `tests/mapPaneToolbar.test.mjs`
- `tests/mapTeardownUi.test.mjs`
- `tests/photoAcceptanceRenderingUi.test.mjs`
- `tests/photoAppendDuplicatesUi.test.mjs`
- `tests/photoCompletionUi.test.mjs`
- `tests/photoDeliveryDefaultsUi.test.mjs`
- `tests/photoDeliveryIntentUi.test.mjs`
- `tests/photoDialogDevUi.test.mjs`
- `tests/photoDirectionLayerUi.test.mjs`
- `tests/photoDirectionUi.test.mjs`
- `tests/photoEvidenceUi.test.mjs`
- `tests/photoExportFlowUi.test.mjs`
- `tests/photoExportLayoutUi.test.mjs`
- `tests/photoExportReturnUi.test.mjs`
- `tests/photoExportWizardUi.test.mjs`
- `tests/photoGmlCaptureApprovalUi.test.mjs`
- `tests/photoHyperlinkReviewUi.test.mjs`
- `tests/photoHyperlinkReviewWritableUi.test.mjs`
- `tests/photoImportAcceptanceFixesUi.test.mjs`
- `tests/photoImportWizardUi.test.mjs`
- `tests/photoLoadedGmiUi.test.mjs`
- `tests/photoManualPlacementUi.test.mjs`
- `tests/photoMapFitUi.test.mjs`
- `tests/photoMapInteractionSlice2.test.mjs`
- `tests/photoMapInteractionSlice2Ui.test.mjs`
- `tests/photoMarkerProvenanceUi.test.mjs`
- `tests/photoPositioningUi.test.mjs`
- `tests/photoSpatialUi.test.mjs`
- `tests/photoVisibilityToggleUi.test.mjs`
- `tests/photoWorkspacePass1dUi.test.mjs`
- `tests/photoWorkspaceStacksUi.test.mjs`
- `tests/photoWorkspaceUi.test.mjs`
- `tests/rettingerPhotoVisibilityUi.test.mjs`
- `tests/sessionLossUi.test.mjs`
- `tests/shellAccessibilityUi.test.mjs`
- `tests/shellAnalysisCorrectnessUi.test.mjs`
- `tests/statsUiContract.test.mjs`
- `tests/streetViewUi.test.mjs`
- `tests/validationV2GmiA7.test.mjs`
- `tests/validationV2RuleCountsBrowser.test.mjs`
- `tests/validationV2RulePresentation.test.mjs`
- `tests/validatorDataTableSlice3Ui.test.mjs`
