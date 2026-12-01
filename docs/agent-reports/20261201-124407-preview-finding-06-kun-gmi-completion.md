# Preview finding 06 — Kun GMI cache fix

2026-12-01 12:44:07 CET. Implemented the fix recommended in the [finding 06 investigation](20261201-123312-preview-finding-06-kun-gmi-investigation.md) on `feature/photo-workspace`, starting at `599f8de7defe3f8130924148cab89e208476ec5e`.

## Outcome

The Rettinger LRU returns a cached proposal only when the original document, effective byte key and exact active transfer-set object match. A recreated move with the same byte key computes and verifies a new proof for the new transfer set, then replaces that key's cache entry. The public effective key and download tracking retain their byte identity. Undo/redo reuses the proof when it restores the same transfer object. The change is confined to the lower-level proposal cache. Export attestation, immutable-source checks, independent byte verification, revised association checks and package checks follow their existing paths. [Proposal cache](../../src/lib/gmi-edit/proposed.mjs#L63)

## Regression coverage

- The three-link LOK → KRN fixture covers the full investigation matrix. It checks GML → GMI before a first move, sibling GML choices, undo/redo, discard and recreate with and without the delivery round trip, undo and save as a new entry, and a different KRN recipient. It also checks byte identity, the current transfer ID, obsolete attestation rejection, original bytes and all four export modes. Loading the Preview cache implementation at `475da81` with a temporary Node hook reproduced the exact export verification error in all three recreated-move cases. The two control cases passed. [Reproduction matrix](../../tests/photoHyperlinkReviewSave.test.mjs#L236)
- A structurally valid transfer with contradictory edits, an identical textual history ID and an identical plan key in another lineage is independently verified and rejected even with a warm cache. The coordinated C3b observer reuses the identical proof on an unchanged remount with an active move and FOTO removals, with zero additional reads of the moved attachment. [Verification guard test](../../tests/photoHyperlinkTransferTransaction.test.mjs#L332) · [C3b reuse test](../../tests/effectiveGmiProposal.test.mjs#L197)
- The production browser saves a move, warms Kun GMI Kontroll, uses Rettinger to discard the restored move, saves it again in FOTO and reaches ready Kun GMI Kontroll. The summary shows one moved reference at 1280×720 and 1366×768, with the footer in view in both captures. [Browser regression](../../tests/photoHyperlinkReviewWritableUi.test.mjs#L344)

## Verification

Expanded targeted verification for the shared cache and delivery workflows.

- **Passed.** `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on `photoHyperlinkReviewSave`, `effectiveGmiProposal`, `gmiEditChangeSets`, `gmiEditSessions`, `gmiEditHyperlinkTransfer`, `photoHyperlinkTransferTransaction`, `photoHyperlinkTransferExport` and `deliveryPlan`. 140 passed and zero failed.
- **Passed.** Fresh isolated `npm.cmd run build -- --webpack` with cached Roboto responses and assets. The built source matched the repository change. The serial production Chrome run used `PHOTO_UI_URL` on a free loopback port and the same Node flags on `deliveryWizardUi`, `gmiEditValidationUi` and `photoHyperlinkReviewWritableUi`. 35 passed, zero failed and zero skipped. The local server was stopped.
- **Passed.** `npx.cmd --no-install eslint` on the five changed JS/MJS files, `git diff --check` and completion-report link checks.
- **Recovered failures.** The first build could not fetch Google Fonts in the sandbox. The first sandboxed Chrome run timed out connecting to DevTools. The browser ran outside the sandbox, and the first connected run exposed a selector in the new test that used the history origin label. The final run used the row's Forkast control and passed.
- **Skipped.** One private-corpus Node case requires `GMI_EDIT_CORPUS`. Full regression, hosted Preview and real-file manual acceptance were outside this slice. The original real-file workflow remains to be retested on a Preview that includes the fix.

The working tree started with the untracked investigation report, which was preserved. This slice changed one application module and four test files and added this report. No staging, commit, push or deployment.
