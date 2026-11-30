# FOTO line-linked photo transfer to GML

2026-11-30, Europe/Oslo. Implemented on `feature/photo-workspace` at `1a2e8f0e12e5e62f7360897c35b679b2c54d3250`. The full R2 run was stopped before implementation. Its results and interrupted coverage are recorded in the [R2 suspension report](20261130-091609-v2-r2-regression-suspended.md).

## Cause and outcome

`photoOccurrenceAssociation` returned `line-link-retained` for a line even after verifying the source fingerprint, occurrence identity and exact ledger references. Delivery controls therefore disabled GML even when the occurrence had a valid, accepted pipe midpoint. The separate GML position rule already accepted that midpoint.

- `photoDeliveryIntent.mjs` now admits verified line and point occurrences through the same per-occurrence delivery decision. Import still starts with the GMI choice for the calculated midpoint. A link with a dismissed FOTO occurrence stays in GMI.
- `photoDeliveryChoice.mjs` uses the calculated midpoint as the originating GMI position for the existing automatic delivery proposal. Moving away can propose GML for an untouched default. Existing explicit choices take precedence. The edit draft's undo and redo restore the proposal together with the position.
- `PhotoDeliveryControls.js` uses wording that covers both originating geometries. `PhotoWorkspaceInspector.js` removes the obsolete message describing all line associations as positionless.
- `deliveryPlan.test.mjs`, `deliveryWizardUi.test.mjs`, the focused FOTO intent, default, exclusion and import tests, and their workspace fixture cover the changed contract.

## Verified exports

The existing delivery planner verifies the live source and selected object and asset references. It validates GML and attachments before authorizing the existing source-preserving GMI patcher. A synthetic shared photo linked to one point and two lines was transferred from one line. Both coordinated modes exported exactly one GML record at the accepted calculated midpoint. The revised GMI bytes matched an independently built expected file, including the other photo hyperlink and sign on the same line, the shared photo's other two associations, the geometry, attributes, Latin-1 text and CRLF line endings. ZIP attachment bytes matched the original photograph. The imported GMI and the registry's source bytes stayed byte-identical.

| Mode | Verified behavior |
| --- | --- |
| Kun GML med bilder | Uses all eligible placed occurrences under its standalone rules and produces a GML package without GMI. |
| Delt levering | Applies the selected hyperlink removal and requires explicit acknowledgement before omitting staged Rettinger field corrections. Returning the occurrence to GMI invalidates the old plan and restores byte-identical GMI when those corrections are omitted. |
| Samlet levering | Includes the same precise hyperlink removal alongside staged Rettinger field corrections. |

An unplaced transfer produced no downloadable package. The standard profile separately reported `capture-time-required` for a placed midpoint without acceptable capture time. Restoring the capture time made the package eligible. Existing direction and profile metadata requirements still apply. Chromium also downloaded and unzipped a Gemini-profile combined package after switching the line to GML by keyboard. It verified the single midpoint, capture time, relative image link, unchanged photo bytes, retained point link and untouched source file.

## Verification

Expanded regression, with synthetic fixtures and a fresh production build in an isolated temporary copy.

- **Node**. `node --test --test-concurrency=1 --test-reporter=tap` ran these files under `tests/` with the `.test.mjs` suffix. **352 passed, zero failed, one skipped**, and zero timeouts. The skipped test requires `GMI_EDIT_CORPUS`.

  ```text
  deliveryPlan deliveryWizard deliveryExclusion photoDeliveryIntent photoDeliveryPlanning
  photoDeliveryDefaults photoDeliveryExclusion gmiPhotoPlacements photoImportComplete
  photoImportOutcome photoLoadedGmi photoLoadedGmiStore photoExportReadiness photoExportPlan
  photoExportRules photoExportSerializers photoExportWizard gmiEditHyperlinkRemoval
  photoHyperlinkTransferIntegration photoEditCommit wizardTransactionContract
  ```

- **Chromium**. Used `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p <free-port>` with `PHOTO_UI_URL` and ran each file serially using `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit`. Final results across the seven files were **34 passed, zero failed, zero skipped**, and zero timeouts. The files were `deliveryWizardUi`, `photoImportWizardUi`, `photoDeliveryIntentUi`, `photoDeliveryExclusionUi`, `photoDeliveryDefaultsUi`, `gmiPhotoPlacementsUi` and `photoExportWizardUi`. Inspected the package screenshots at 1280×720 and 1366×768. The midpoint notice and the package footer stayed reachable.
- **Static and build**. `npx.cmd --no-install eslint` on all changed JS and MJS files, `git diff --check` and fresh `npm.cmd run build` passed. Next.js 16.1.6 emitted a Browserslist data age advisory.
- **Earlier attempts**. An initial test treated an array return as a result object. The first expanded Node run found two stale expectations for delivery after accepting an EXIF position away from a midpoint. The first browser run had three failing cases caused by a startup control selector, a stale line button assertion and a hard-coded fixture count. Corrected each test and reran the affected suites. Logs and screenshots are under `%TEMP%/gmi-foto-line-transfer-20261130/`.

## Remaining acceptance

Vercel Preview and recipient import with representative real data remain unverified for this fix. Verify the selected pipe occurrence, its estimated position and the remaining links in the downloaded package on Preview. Coordinated delivery still requires a verified binding to the loaded GMI. Full R2 was left suspended. The implementation and reports are local working-tree changes. The index, Git refs and release metadata were left untouched, and no deployment was performed.
