# Preview finding 06 — Kun GMI rejects a recreated hyperlink move

2026-12-01 12:33:12 CET. Investigated Preview commit `475da81e6374bdd70f1a9d46240369b2a7f9aabc`. The local branch `feature/photo-workspace` started clean at `599f8de7`; `git diff --exit-code 475da81 HEAD -- src tests` confirmed identical application and test sources.

## Root cause

The Rettinger proposal cache returns the first move's verified bytes **with its obsolete history ID**. Saving the same LOK → KRN move again after Forkast creates `cs-2`, while its transfer `planKey`, effective byte key and original document object are identical to `cs-1`. The proposal cache uses the original document and effective byte key, but stores `transferSetId` inside the cached result. Forkast removes the active entry and clears redo without evicting that cached result. Angre/Gjør om restores the original entry and ID, so it passes. Saving anew after Angre creates a new ID and reproduces the failure. The move transaction independently verifies the candidate in a private cache, so saving the new move succeeds. [History and effective key](../../src/lib/gmi-edit/session.mjs#L104) · [Transfer plan key](../../src/lib/gmi-edit/hyperlinkTransfer.mjs#L219) · [Commit verification](../../src/lib/gmi-edit/hyperlinkTransferCommit.mjs#L107) · [Proposal cache](../../src/lib/gmi-edit/proposed.mjs#L118)

Kun GMI verifies the live FOTO view and replans the transfer with zero delivery removals. `buildGmiFieldExport` accepts the current `cs-2` attestation and compiles the current transfer, then compares `cs-2` to the cached proposal's `cs-1`. It returns `hyperlink-transfer-verification-failed` before the independent export byte verifier or revised association check runs. The plan blocks access to the output bytes. The probe separately verified the cached bytes against the current transfer contract. Invalidating just the test document's proposal cache made the same export pass, with bytes identical to the first Kun GMI result and the current ID in the summary. An attestation naming `cs-1` was still rejected. [Kun GMI preflight](../../src/lib/delivery/deliveryPlan.mjs#L274) · [Failing guard and byte verifier](../../src/lib/gmi-edit/exportGmi.mjs#L128)

The FOTO GML → GMI transition deletes the stored transfer decision. It retains `userChosen` for automatic position defaults, while the layer's delivery snapshot key returns to its prior value. The photo record ID, occurrence key (`[source fingerprint, object key, asset ID]`), source, association ledger and moved reference group held steady. The live FOTO view reported `current` and reconciled the proposed association at KRN. Samlet and Delt compose from the original with the current transfer and any applicable removals, then check the revised associations and attachments. Kun GML uses the verified FOTO projection. All three passed in the warm-cache failure cases, and the coordinated proposal fingerprint matched Samlet. [FOTO delivery writes](../../src/lib/photos/photoSession.mjs#L1670) · [Live FOTO transfer view](../../src/lib/photos/photoHyperlinkTransfer.mjs#L343) · [Revised association checks](../../src/lib/delivery/deliveryRevision.mjs#L56)

## Synthetic reproduction

Use the existing `transferFixture` with three synthetic photo hyperlinks (A, B, C) on one LOK and a nearby KRN with an empty `S_HYPERLINK`. Accept each photograph at its original GMI point. Save the B → KRN move using the hyperlink review reducer and save action, and run Kun GMI Kontroll through `captureDeliverySnapshot` and `buildDeliveryPlan` to populate the cache. Use the production FOTO delivery-choice dispatch and Rettinger history transitions for the following cases. [Fixture helper](../../tests/helpers/photoHyperlinkTransferFixtures.mjs) · [Review test setup](../../tests/photoHyperlinkReviewSave.test.mjs)

| Sequence | Kun GMI Kontroll |
| --- | --- |
| First move, then change A and C to GML | Ready before and after, with identical Kun GMI bytes |
| Angre / Gjør om that move | Ready on both steps. Angre returns original bytes and Gjør om restores the first move's bytes. |
| Forkast, change B to GML and back to GMI, save the same move | Blocked with the reported error |
| Forkast and save the same move, leaving FOTO delivery choices alone | Blocked with the same error |
| Fresh session, change B to GML and back before its first move | Ready |
| Forkast and move B to a different KRN | Ready with a different plan key |
| Angre and save the same move as a new entry | Blocked with the same error |

## Recommended fix

Bind cached proposal proofs that carry transfer history metadata to the exact active transfer-set object as well as the effective byte key. Recompute and independently verify on an identity mismatch, while preserving the public effective key for byte identity and existing download tracking. Keep the current transfer attestation and ID checks, source and stale-session gates, independent verification of export bytes, and revised association and attachment checks. Add a focused regression that warms the first move's proposal, discards and recreates it, and verifies Kun GMI returns the same expected bytes under the new ID while the old attestation is refused. Include the GML → GMI control case.

## Verification and Git

- **Passed.** Focused synthetic probe (`node $env:TEMP/gmi-finding-06-20261201.mjs` from the repository) asserted the matrix, cache identity, independent byte verification, restored output after document-local cache invalidation, mode results and blocked payload access. The probe used application owners in Node without browser automation.
- **Passed.** `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit tests/photoHyperlinkReviewSave.test.mjs tests/photoHyperlinkTransferExport.test.mjs tests/gmiEditSessions.test.mjs` reported 45 passed, zero failed and zero skipped. `git diff --check` and the report link check passed.
- **Omitted.** Full regression, production build and hosted or real-file retest. Repeat the reported Preview workflow after a fix for manual acceptance.
- This report is the only repository change. No staging, commit, push or deployment.
