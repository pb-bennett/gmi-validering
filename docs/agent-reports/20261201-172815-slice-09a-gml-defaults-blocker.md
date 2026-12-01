# Slice 09a completion report — blocked at the GML defaults prerequisite

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Scope and outcome

The approved [findings 04, 08 and 09 plan](20261201-155136-manual-acceptance-findings-04-08-09-plan.md) requires every supported standalone positioning route to default an untouched, unlinked photo to GML before the scoped planner can be implemented.

A synthetic standalone-layer probe exercised the FOTO session entry points. Each case asserted that the accepted position was saved and that the resulting delivery status was `include`.

| Route | Entry point | Result |
| --- | --- | --- |
| EXIF at import | `completeImport` with EXIF placement | Passed |
| GML at import | `importPositioningGml` and `completeImport` with GML placement | Passed |
| Manual placement | `beginPhotoEdits` and `applyPhotoEdits` on an unplaced photo | Failed. The position was saved and the delivery status stayed `not-selected`. |
| Subsequent positioning wizard | `beginSourceWorkflow`, `reviewSourceWorkflowPositions` and `commitSourceWorkflow` with an EXIF candidate | Passed |

The [manual edit save path](../../src/lib/photos/photoSession.mjs#L1493) supplies the position to the delivery effect without opting into `includeUnlinked`. The [shared effect](../../src/lib/photos/photoDeliveryChoice.mjs#L224) defaults that flag to false. The existing [defaults test](../../tests/photoDeliveryDefaults.test.mjs#L402) explicitly asserts the current manual-placement behavior. Under the proposed default scope, this route would omit a photo whose position the user saved.

The prerequisite stopped implementation before any planner or application changes. The report is the only new repository file. Permanent route coverage and real-file acceptance remain pending.

## Verification and Git

- Level selected: expanded for 09a, gated on standalone route verification.
- Passed: three of four cases in an inline `node --input-type=module` probe using `node:test`, synthetic PNG metadata and application-generated GML. `git diff --check` and report target checks passed.
- Failed: the manual placement assertion expected `include` and received `not-selected`. The probe exited with code 1.
- Skipped after the gate failed: expanded planner tests, production build, browser checks and lint. Full regression was outside the requested scope.
- Repository: `feature/photo-workspace` at `adb1175e5d8f1922ef8e65c423d7e42653f1d334`, four commits ahead of its remote-tracking branch. Existing untracked reports were preserved. No staging, commit, push or publication.
