# FOTO pipe midpoint GML export policy

2026-11-30, Europe/Oslo. Branch `feature/photo-workspace` at `8719c39`. This follow-up supersedes the midpoint export restriction in the [import completion report](20261130-075326-foto-pipe-midpoint-import.md).

A valid estimated pipe midpoint is eligible for GML immediately after import. The export review and delivery report identify it under «Informasjon». The existing FOTO source label and review indication remain. The GML uses the standard point geometry and the profile's existing metadata and height rules. A manual adjustment is optional, and a saved adjustment becomes the exported position. Combined delivery retains the existing line hyperlink policy and per-occurrence choices.

The regression verifies that a 2D GML point uses the calculated midpoint, retains its provenance in the delivery plan and contains only the standard GML fields. An occurrence with invalid geometry remains unplaced and is omitted from a mixed export. When it is the only selected occurrence, the ordinary `no-placed-photos` rule blocks export. Required capture time is still checked independently.

Changes are in `src/lib/photos/export/photoExportRules.mjs`, `src/lib/delivery/deliveryWizard.mjs`, `tests/photoImportComplete.test.mjs`, and `tests/photoImportWizardUi.test.mjs`.

## Verification

Expanded targeted verification covered import through production GML delivery.

- Passed. `node --test --test-concurrency=1 --test-reporter=tap` on `photoImportComplete`, `photoImportOutcome`, `gmiPhotoPlacements`, `photoExportReadiness`, `photoExportPlan`, `photoExportRules`, `photoExportSerializers`, `photoExportWizard`, `photoDeliveryIntent`, `deliveryPlan` and `deliveryWizard` under `tests/`. 251 passed.
- Passed. Serial production Chrome tests selected by `--test-name-pattern 'unified import wizard|normal path:'` in `tests/photoImportWizardUi.test.mjs` and `tests/photoExportWizardUi.test.mjs`. Two passed. The import scenario reached ZIP download eligibility before manual movement. Screenshots at 1280×720 and 1366×768 showed the informational entry and reachable footer.
- Passed. Scoped `npx.cmd --no-install eslint`, `git diff --check` and `npm.cmd run build`. The build emitted a stale Browserslist data notice.
- No failures or skips in the selected runs. Full regression, private datasets and external recipient imports were outside this follow-up.

The original implementation and this follow-up remain in the working tree. The index and Git refs were left unchanged.
