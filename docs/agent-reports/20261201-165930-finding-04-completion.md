# Finding 04 — reversible correction discards

Implemented finding 04 and decisions D4a–D4c on feature/photo-workspace at db3787cfcd055c52622e8b73741daa503be69817.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Outcome

Individual Forkast can be undone and redone from any position. The dependent-correction warning and earlier-transfer refusal still apply. Forkast alle asks for confirmation, counts moved image links when present and is one reversible operation. Rettinger names operations in its history tooltips and offers contextual Angre after discarding.

The session restores the exact active list of frozen change-set objects and refuses a mismatched basis. New operations clear redo. Restoring a discarded move against the same FOTO state produces the same transfer ID and byte-identical Kun GMI output. If FOTO changed, restoration is allowed and the existing conflict gates block all delivery modes. FOTO state ownership and the proposal cache implementation were preserved.

## Changed files

- History: src/lib/gmi-edit/session.mjs.
- Rettinger: src/components/gmi-edit/useGmiEditLayer.js, GmiEditWorkspace.js, GmiChangeList.js, GmiChangeSetDetail.js and gmiEdit.css.
- Tests: tests/gmiEditChangeSets.test.mjs, gmiEditSessions.test.mjs, gmiEditDraftGuardUi.test.mjs, photoHyperlinkReviewSave.test.mjs, photoHyperlinkTransferTransaction.test.mjs and photoHyperlinkReviewWritableUi.test.mjs.

## Verification

Level: expanded.

- Passed: node --test --test-concurrency=1 tests/gmiEditSessions.test.mjs tests/gmiEditChangeSets.test.mjs tests/gmiEditWorkspace.test.mjs tests/gmiEditHyperlinkTransfer.test.mjs tests/photoHyperlinkTransferTransaction.test.mjs tests/photoHyperlinkReviewSave.test.mjs tests/effectiveGmiProposal.test.mjs tests/deliveryPlan.test.mjs. 161 passed.
- Passed: npm run build.
- Passed: node --test --test-concurrency=1 tests/gmiEditDraftGuardUi.test.mjs tests/gmiEditSelectionUi.test.mjs tests/photoHyperlinkReviewWritableUi.test.mjs. 26 passed against the fresh production server using PHOTO_UI_URL. Covered Avbryt, Escape, bulk confirmation and reapplication, and contextual undo/redo of a hyperlink discard. Inspected Rettinger footer screenshots at 1280×720 and 1366×768. The production server was stopped after verification.
- Passed: npx --no-install eslint on the affected JS and MJS files, and git diff --check.
- Failed: none on final runs. The initial Node run exposed two assertions expecting irreversible bulk discard. They now verify the approved restoration contract. A new byte comparison initially tried to read a stale delivery plan and was fixed to capture its bytes while the plan was current.
- Skipped: one optional private M2 corpus case requires GMI_EDIT_CORPUS. Full regression was omitted as requested. Real-file manual acceptance remains outstanding.

## Git

The existing tracked and untracked finding 08 work and earlier untracked reports were preserved. Scope was limited to finding 04. No files were staged, committed or pushed.
