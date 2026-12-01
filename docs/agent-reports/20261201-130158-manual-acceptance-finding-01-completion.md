# Manual acceptance finding 01 — save delivery choices in hyperlink review

2026-12-01 13:01:58 CET. Implemented on `feature/photo-workspace` from `9e8b192e3a2187acfe4a481771c910bc568342e2`.

## Outcome

«Gjennomgå i FOTO» now saves «Lever som GML» and «Ikke med i leveransen» from Kontroll. Closing before saving discards the draft. A single save can combine delivery choices and hyperlink relocations. FOTO owns the saved per-occurrence choices, and Rettinger owns one undoable history entry for the relocations. Undoing the relocation leaves the saved delivery choices in place. A move and a delivery change for the same photograph remain incompatible because the move protects the photograph's delivery state.

The save rechecks the captured GMI, FOTO and Rettinger basis and matches each delivery choice to the original source, object, occurrence and reference group. A failed mixed commit rolls back both owners before the restored state is published. A receipt lists what was saved and «Kontroller i Validator» returns to Foreslått. Validator carries the established FOTO scope into the review when one is available. The existing shared proposal refreshes from the saved state and applies the existing delivery verification and readiness gates. Original GMI bytes remain immutable.

## Changed files

- Review progression, save planning and receipt. [photoHyperlinkReview.mjs](../../src/lib/photos/photoHyperlinkReview.mjs) · [photoHyperlinkReviewSave.mjs](../../src/lib/photos/photoHyperlinkReviewSave.mjs) · [PhotoHyperlinkReviewDialog.js](../../src/components/photos/PhotoHyperlinkReviewDialog.js)
- Scope handoff and coupled owner commit. [ValidationV2Workspace.js](../../src/components/validation-v2/ValidationV2Workspace.js) · [photoHyperlinkTransfer.mjs](../../src/lib/photos/photoHyperlinkTransfer.mjs) · [photoSession.mjs](../../src/lib/photos/photoSession.mjs) · [editSessions.mjs](../../src/lib/gmi-edit/editSessions.mjs)
- Existing regression suites now cover the new save behavior. [Decision tests](../../tests/photoHyperlinkReview.test.mjs) · [Save tests](../../tests/photoHyperlinkReviewSave.test.mjs) · [Production walkthrough](../../tests/photoHyperlinkReviewWritableUi.test.mjs)

## Verification

Expanded targeted verification covered the affected owner state, review, shared proposal and delivery paths.

- **Passed.** `node --test --test-concurrency=1` on `photoHyperlinkReview`, `photoHyperlinkReviewSave`, `photoHyperlinkTransferTransaction`, `photoHyperlinkTransferExport`, `effectiveGmiProposal`, `wizardTransactionContract`, `photoDeliveryIntent` and `photoDeliveryPlanning`. 116 passed, zero failed and zero skipped. The mixed save test verifies rollback on a Rettinger failure, one publication per changed owner on retry, Original byte identity and a match between the verified proposal fingerprint and Samlet levering's GMI bytes.
- **Passed.** `npm.cmd run build`. The serial production Chrome command was `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit tests/photoHyperlinkReviewUi.test.mjs tests/photoHyperlinkReviewWritableUi.test.mjs tests/photoDeliveryIntentUi.test.mjs`, with `PHOTO_UI_URL` pointing to the fresh loopback build. 13 passed, zero failed and zero skipped. The browser verifies cancellation, both direct delivery choices, immediate updates in Validator, Original findings, restoration from FOTO, Rettinger history and export safeguards. Kontroll and receipt screenshots were inspected at 1280×720 and 1366×768. The local server was stopped.
- **Passed.** `npx.cmd --no-install eslint` on all changed JavaScript and MJS files, report links and `git diff --check`.
- **Recovered failures.** The first Node run used a nonexistent proposal bytes accessor. The test now compares the exported bytes against the proposal's SHA-256 fingerprint. Sandboxed Chrome timed out connecting to DevTools. Chrome outside the sandbox connected. An initial browser assertion expected a blocked GML proposal, and the synthetic fixture met the delivery requirements. The final assertion checks the verified proposal and its recomputed findings.
- **Omitted.** Full regression, hosted Preview and real-file manual acceptance. The manual acceptance scenario still needs independent confirmation with the original delivery.

The working tree started clean. The implementation, tests and this report are unstaged. No Git refs or publication state changed.
