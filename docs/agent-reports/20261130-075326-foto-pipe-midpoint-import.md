# FOTO pipe midpoint import

2026-11-30, Europe/Oslo. Repository `C:\GitHub\gmi-validering-test`, branch `feature/photo-workspace`, HEAD `8719c39`. The starting worktree was clean.

The GML export policy described below was superseded by the [GML export policy follow-up](20261130-081711-foto-pipe-midpoint-gml-policy.md).

## Outcome

- A confident line-object match produces its own FOTO occurrence. The midpoint is interpolated at half the accumulated 2D length in the declared GMI source CRS and projected with the existing strict photo coordinate transform. Height does not affect the calculation. Missing coordinates, invalid coordinate rows, zero horizontal length and unusable CRS leave the occurrence without a GMI position.
- Import review counts a photo as placed when all of its occurrences are positioned. A photo with any estimated placement also appears under «Trenger kontroll». The estimate is labelled «GMI – ledningsmidtpunkt (anslått)». A usable GMI point takes precedence for its own occurrence. If the user enables GPS fallback, usable image GPS takes precedence over a line estimate.
- The occurrence and immutable source association remain linked when a position is accepted or moved. The existing combined-delivery policy keeps line hyperlinks in GMI. Shared GML export rules block an estimated midpoint while it is the current position. A saved manual position or accepted replacement source can be used subject to existing export requirements. Point-only hyperlink relocation continues to use source points.

## Changed files

- Geometry and source evidence in `src/lib/analysis/lineSampling.js`, `src/lib/parsing/gmiParser.js` and `src/lib/photos/gmiPhotoSource.mjs`.
- Occurrence planning, candidate acceptance, review and delivery in `src/lib/photos/photoSession.mjs`, `photoSpatial.mjs`, `photoImportOutcome.mjs`, `photoPresentation.mjs`, `photoDeliveryChoice.mjs`, `photoDeliveryIntent.mjs` and `export/photoExport{Rules,Diagnostics}.mjs`.
- Norwegian provenance and review copy in `src/components/photos/Photo{GmiSummary,ImportReviewStep,MapPopup,PositioningWizard,WorkspaceInspector}.js`.
- Synthetic regressions and updated occurrence expectations in `tests/gmiPhotoPlacements{,Ui}.test.mjs`, `tests/gmiPhotoPlacementCorpus.test.mjs`, `tests/photoDeliveryExclusion.test.mjs`, `tests/photoDeliveryIntent{,Ui}.test.mjs`, `tests/photoImport{Complete,Outcome,WizardUi}.test.mjs` and `tests/photoLoadedGmi.test.mjs`.

## Verification

Expanded targeted verification covered parsing through import and manual edit, shared GML safeguards, source and transaction boundaries, plus the production wizard and delivery UI.

- Passed. `node --test --test-concurrency=1 --test-reporter=tap` on `gmiPhotoPlacements`, `gmiPhotoPlacementCorpus`, `gmiPhotoAssociations`, `photoImportComplete`, `photoImportOutcome`, `photoDeliveryIntent`, `photoDeliveryDefaults`, `photoDeliveryExclusion`, `photoExportFlow`, `photoLoadedGmi`, `photoSourceWorkflow`, `photoSourceWorkflowDraft`, `photoExportPlan`, `photoExportReadiness`, `photoEditCommit`, `photoHyperlinkTransferIntegration`, `deliveryPlan` and `wizardTransactionContract` under `tests/`. 295 passed, 2 private-corpus cases skipped.
- Passed. `npx.cmd --no-install eslint` on all changed JS and MJS files, `git diff --check`, and `npm.cmd run build`. The Windows `npm` PowerShell shim was blocked by execution policy, so the build used the command shim. The build emitted a stale Browserslist data notice.
- Passed. Chrome harness smoke test and serial production browser tests using `PHOTO_UI_URL=http://127.0.0.1:3200` for `photoImportWizardUi`, `photoImportAcceptanceFixesUi`, `gmiPhotoPlacementsUi`, `gmiPhotoAssociationsUi` and `photoDeliveryIntentUi`. Six workflow cases passed and one private browser case skipped. The wizard test checked the placed count, estimate warning, teal GPS toggle, GPS precedence and manual drag/save. Screenshots at 1280×720 and 1366×768 were inspected for warning visibility, scroll access and footer fit.
- Initial browser attempt failed at DevTools startup inside the sandbox. The same harness passed outside the sandbox against the fresh production build.

Full regression and private-corpus acceptance were omitted. The reported 47-photo dataset was never accessed. Its geometry and expected position totals remain unverified on real data.

The changes are in the working tree. Git refs were left at `8719c39` and no changes were staged, committed or published.
