# Slice 09a completion report — automatic GML defaults and scoped export planner

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Outcome

The approved manual placement follow-up resolves the [09a prerequisite blocker](20261201-172815-slice-09a-gml-defaults-blocker.md). FOTO's existing shared delivery effect now runs with unlinked inclusion enabled when accepting a manual position. The same confirmed edit saves the position and its automatic GML choice. Explicit choices, linked-photo behavior and cancellation boundaries remain governed by the existing FOTO logic. The prerequisites passed for EXIF import, GML import, manual placement and subsequent positioning before planner implementation.

The [approved 09a planner](20261201-155136-manual-acceptance-findings-04-08-09-plan.md) captures a scope for Kun GML med bilder. It defaults to GML selections, supports GMI and GML together, and supports all occurrences. It derives member IDs and distinct photograph and placement counts from the captured FOTO choices. The two selective scopes block occurrences needing review. The all scope includes them subject to the existing export safeguards. Both forms of Ikke remain distinct in FOTO. Only in-scope accepted positions become features, and repeated placements share their original attachment.

The planner checks the exact expected placed occurrence set before serializing. The pre-transfer unplaced confirmation applies only to in-scope moved occurrences, and confirmed placement uses the verified recipient position. Stale-plan, active transfer verification, GML validation and attachment checksum gates continue to apply. The planner performs no FOTO or Rettinger writes. The coordinated proposal and cache were left in place, and the scope is absent outside photos-only mode.

## Changed files

- `src/lib/photos/photoSession.mjs` and `src/lib/photos/photoDeliveryChoice.mjs` connect the confirmed manual placement to the shared delivery effect and document the route.
- `src/lib/delivery/deliveryPlan.mjs` and `src/lib/delivery/index.mjs` define, capture and verify the scope and expose its summary. `src/lib/photos/export/photoExportPlan.mjs` counts the distinct images within the selected occurrences.
- `tests/photoDeliveryDefaults.test.mjs` and `tests/photoDeliveryDefaultsUi.test.mjs` verify accepted positioning routes and manual cancellation. Node coverage also verifies explicit inclusion and opt-out survive position acceptance. The prior expectation that manual placement leaves an untouched unlinked photo as Ikke was replaced by a route-level GML assertion.
- `tests/deliveryPlan.test.mjs`, `tests/deliveryExclusion.test.mjs`, `tests/photoHyperlinkTransferExport.test.mjs` and `tests/helpers/deliveryFixtures.mjs` cover scoped and existing verification behavior. Tests that require the former all-occurrences behavior now request the all scope, or request the inclusive scope where testing retained GMI moves. The delivery fixture explicitly omits unlinked photos unless a test includes them, keeping assertions about byte-exact GMI and attachment membership.

## Expanded verification

- Passed: `node --test tests/photoDeliveryDefaults.test.mjs` at the prerequisite gate, 18 passed, 0 failed, 0 skipped.
- Passed: `node --test --test-concurrency=1` with `deliveryPlan`, `deliveryExclusion`, `photoExportPlan`, `photoExportPackage`, `photoHyperlinkTransferExport`, `photoDeliveryIntent`, `photoDeliveryDefaults`, `photoImportComplete`, `photoInspectorPresentation`, `photoLoadedGmi` and `effectiveGmiProposal` test files, 172 passed, 0 failed, 0 skipped. The initial planner run exposed obsolete fixture assumptions about manual placement and the old all-occurrences default. The final run preserved the byte, checksum and fail-closed assertions with updated setup and explicit scopes.
- Passed: `npm run build -- --webpack` in an isolated temporary copy. Next.js reported the Browserslist data-age warning.
- Passed: `node --test --test-concurrency=1 tests/photoDeliveryDefaultsUi.test.mjs` against the fresh production build on local port 49597, 6 passed, 0 failed, 0 skipped, including the four standalone positioning routes. The test-owned server was stopped. Node reported the module-type classification warning.
- Passed: `npx --no-install eslint` on all changed JS/MJS files, `git diff --check` and report link target checks.
- Final failures and skips: none in the selected automation. Full regression, 09b acceptance and real-file acceptance were outside this run.

## Remaining acceptance and Git

Slice 09b owns the scope controls, acknowledgements, scoped readiness, and scope wording in Kontroll, inventory and reporting. Until that slice lands, the existing wizard calls the planner's new GML-only default while its explanations still describe the previous all-placements behavior. Real-file manual acceptance remains outstanding.

Work stayed on `feature/photo-workspace` at `adb1175e5d8f1922ef8e65c423d7e42653f1d334`. The seven existing untracked report entries, including the blocker report, were preserved. Nothing was staged, committed, pushed or deployed.
