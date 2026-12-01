# Finding 08 — positioning defaults completion

2026-12-01 16:47. Scope: approved finding 08 only. Branch `feature/photo-workspace`, starting HEAD `db3787cfcd055c52622e8b73741daa503be69817`.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Outcome and reproduction gate

Before application changes, a fresh production build and synthetic mixed GMI/GML browser fixture reproduced the gate: including GMI, reaching Plassering, then adding GML selected `EXIF GPS` for the unlinked photo. Adding GML first selected `GML: positions.gml (1)`. After the change both orders selected GML. The browser test exercises actual wizard controls and keeps all choices in the draft.

Automatic unplaced defaults now yield to a newly introduced GMI or GML default. Explicitly edited choices, focused scope, existing placements and late EXIF retain their established behavior. Saved placements and commit gates are unchanged. `src/lib/photos/photoPositioning.mjs` implements the change; `tests/photoGmiDefaults.test.mjs` and `tests/photoAutoMetadata.test.mjs` cover the carry-over contract; `tests/finding08GateUi.test.mjs` records the browser regression. The old automatic EXIF assertion was updated to the approved contract; a non-default empty choice remains preserved.

## Verification

Testing level: focused. Passed:

- `npm run build` (fresh production build before and after implementation).
- `node --test --test-concurrency=1 tests/photoPositioning.test.mjs tests/photoDeliveryDefaults.test.mjs tests/photoGmiDefaults.test.mjs tests/photoAutoMetadata.test.mjs`: 83 passed. An initial run exposed an obsolete empty-choice assertion; it was corrected and the rerun passed.
- With `PHOTO_UI_URL` pointing to the fresh local production server: `node --test --test-concurrency=1 tests/finding08GateUi.test.mjs tests/photoDeliveryDefaultsUi.test.mjs tests/photoPositioningUi.test.mjs`: 3 passed, 1 skipped.
- `npx --no-install eslint src/lib/photos/photoPositioning.mjs tests/photoAutoMetadata.test.mjs tests/photoGmiDefaults.test.mjs tests/finding08GateUi.test.mjs`: passed.
- `git diff --check`: passed (Git reported a line-ending conversion warning on the existing test file).

Skipped: the optional 148-photo private-corpus browser case lacked `PHOTO_GML_FIXTURE`. No matching separate `photoPositioningWizard*` Node file exists. Full regression was deliberately omitted as requested. Synthetic automation does not replace real-file manual acceptance, which remains outstanding. No recipient compatibility claim is made.

## Git and deviations

Existing untracked reports were preserved. No commit, push, branch change or deployment. The task's temporary production server was stopped. No deviations from the approved slice.
