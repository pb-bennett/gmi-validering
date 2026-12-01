# APPROVED IMPLEMENTATION PLAN — Manual acceptance findings 04, 08 and 09

2026-12-01 15:51:36. Investigation and plan on `feature/photo-workspace` at `33febde`. **Status: approved on 2026-12-01.** Decisions D4a–D4c and D9a–D9e were approved as recommended, with the clarifications recorded under «Approved decisions». The approved implementation order is **08 → 04 → 09a → 09b**. The working tree had six untracked reports from earlier tasks, and they were preserved. Inputs were today's completion reports for findings 06, 01 and 02/03/05 and the owning code. The broader release-readiness audit was not repeated.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Finding 04 — Correction history

### Observed facts

- History is linear: `changeSets` (active) and `redo` (sets). Angre moves the last active set to `redo`. Gjør om moves it back only if the session `stateKey` (ordered IDs) matches the set's build basis. [session.mjs](../../src/lib/gmi-edit/session.mjs#L373)
- A single Forkast removes the set from anywhere, **clears redo** and records nothing it could undo. Forkast alle does the same for all sets. [discardGmiChangeSet](../../src/lib/gmi-edit/session.mjs#L399)
- Forkast refuses an earlier transfer set while a later one exists (`transfer-set-has-later-transfers`). Later transfer sets are cumulative. The UI shows the refusal only after the click. [gmiEditView.mjs](../../src/lib/gmiEditView.mjs#L143)
- A single Forkast asks for confirmation only when `gmiChangeSetDependents` finds later sets on the same object, conflict replacements or eligibility-built batches. [GmiEditWorkspace.js](../../src/components/gmi-edit/GmiEditWorkspace.js#L323)
- **Forkast alle confirmation, checked in the code.** It always opens `GmiConfirmDialog`. Avbryt has focus by default, Escape cancels and the confirm button uses the red treatment. The body gives the count, says whether the corrections are downloaded and says the undo history is cleared. Two browser tests click through the dialog (`gmiEditDraftGuardUi`, `gmiEditSelectionUi`). No test asserts that Avbryt or Escape leaves the history intact. The body does not mention moved image links (`bildelenker`). Layer removal and Nullstill use their own confirmed disposal and are outside this finding.
- **Interaction with hyperlink moves.** When a move is undone or discarded, FOTO's transfer lock is released. Restoring the move with Gjør om re-enables the lock without checking FOTO first. If FOTO changed in between, `photoHyperlinkTransferView` reports `conflict` or `invalid`, and every export fails closed. [photoHyperlinkTransfer.mjs](../../src/lib/photos/photoHyperlinkTransfer.mjs#L368) · [conflict test](../../tests/photoHyperlinkTransferTransaction.test.mjs#L370)
- **Effect of the finding 06 fix.** The proposal cache is keyed on the transfer-set object. A restore that brings back the same object reuses the verified proof, and a recreated move computes a new one. Delivery choices saved in the same review save (finding 01) belong to FOTO and stay when the move is undone.

### Recommended design

Replace the set-based redo stack with an **operation history** in `session.mjs`, keeping `changeSets` as the active list and its existing consumers:

- Operations are `stage`, `discard` (id and original index) and `discard-all` (the prior list). Angre reverses the last operation and Gjør om reapplies it. Any new operation clears redo, as stage does today.
- Each reversal or reapplication restores an exact earlier list of the same frozen set objects, so the `stateKey`, transfer cumulativeness and provenance checks stay valid. It must still check that the current list matches the operation's recorded result, failing with `stale-change-set` if not.
- Forkast anywhere in the history keeps its current semantics and dependents warning. The earlier-transfer refusal is unchanged.
- Restoring a transfer set by Angre of a Forkast follows the **same rules as Gjør om** (D4b). The existing conflict view and export gates stay authoritative.
- Forkast alle is one undoable operation and keeps its confirmation (D4a). A single Forkast keeps only the dependents warning (D4c).
- Download state needs no change because it follows the effective key.
- UI: the Angre and Gjør om tooltips name the operation, for example «Angre forkasting: …». The «Forkastet: …» notice gets a contextual «Angre» link, matching the existing contextual «Gjør om». An earlier transfer's Forkast stays focusable with `aria-disabled` and its existing message as a tooltip, through `PhotoIconButton` or the same pattern. Change the Forkast alle text from «Angre-historikken tømmes også» to say it can be undone, and add the count of moved image links when it is non-zero.
- **Deliberate contract change:** tests that assert Forkast clears redo or cannot be undone must be updated with an explanation. Equivalent safety assertions stay: stale-basis refusal, transfer cumulativeness and FOTO conflict fail-closed.

## Finding 08 — Positioning defaults

### Investigation (mechanism confirmed; manual click order not recorded)

The import wizard is not involved, because the user picks the placement kind explicitly there. The inconsistency is in the positioning wizard's choice carry-over, `photoSourcePositionChoices`. [photoPositioning.mjs](../../src/lib/photos/photoPositioning.mjs#L119)

1. `planPhotoSourcePositions` sets `defaultChoice` to GMI first, then GML, then a single EXIF option. This priority is correct.
2. When a **GMI** source is added with «Ta med kilden», the wizard calls `positions()` and goes straight to Plassering. [PhotoPositioningWizard.js](../../src/components/photos/PhotoPositioningWizard.js#L280) A Samlet levering removes the hyperlinks of GML-delivered photographs from its GMI. Those photographs have no GMI option yet, so their default becomes EXIF, and the default is written into `choices`.
3. When the **GML** source is added later, the «new GML» branch applies only when `!choices[photoId]`. The automatic EXIF default cannot be told apart from a user choice, so the branch is skipped and the unchanged EXIF candidate is kept.

A pure-function probe confirmed this. The order «EXIF-only plan, then GML added» gives `{p1: 'exif-1'}`. With GML present in the first plan, the result is `{p1: 'gml-1'}`. The same path also explains the correct results. A standalone import with GML, or GML added before Plassering, builds no earlier EXIF plan, and the later Delt case most likely added the GML first. **This is an order-dependence defect in choice carry-over, not a GML/EXIF priority defect.** The exact manual click order should be confirmed. A browser reproduction is part of the fix slice.

### Approved change

**Gate: browser reproduction before implementation.** The original manual click order remains unconfirmed. The 08 slice must first reproduce the defect in the production browser harness with a synthetic mixed GMI/GML delivery: include the GMI source, reach Plassering, then add the GML source, and observe EXIF proposed. It must also check that adding the GML first proposes GML. Record the result in the completion report. If the defect does not reproduce, stop and report back instead of changing code.

After a confirmed reproduction, in `photoSourcePositionChoices`, treat a previous choice as **automatic** if it equals `before.defaultChoice` and the photograph is not in `editedIds`. Replace it with the new `defaultChoice` only when that default comes from a GMI or GML option new since the previous plan. Keep these rules unchanged: `editedIds` (explicit choices, including «Behold alle gjeldende» and the per-source buttons), `focusedPhotoId`, rows with an accepted `current` placement (they keep the existing EXIF→GML proposal only), «late EXIF never widens a review» and the guarded commit. Saved placements are never changed; only the unsaved wizard proposal changes.

## Finding 09 — Selective standalone GML export (approved design)

### Observed facts

- Kun GML med bilder (`photos-only`) exports every occurrence with an approved position and ignores FOTO delivery choices. Unplaced occurrences are left out and reported. [deliveryPlan.mjs](../../src/lib/delivery/deliveryPlan.mjs#L318)
- `buildPhotoExportPlan` already takes `occurrenceIds`, and combined/split delivery uses it. For a scoped plan, `counts.uniqueImages` still reports `snapshot.assets.length` and must be scoped. [photoExportPlan.mjs](../../src/lib/photos/export/photoExportPlan.mjs#L69)
- `captureDeliverySnapshot` already captures FOTO's `deliveryChoices` in every mode, and `isLive()` checks `isPhotoDeliverySnapshotCurrent`. A change to delivery choices therefore already makes a Kun GML preview stale.
- Statuses and colours: `transfer` and `include` show as GML, `keep-link` as GMI, `exclude` and `not-selected` both as «Ikke», plus `review`. An unlinked occurrence becomes a GML inclusion automatically when a position is accepted (`photoPositionDefaultsToGml`). A moved occurrence is always `keep-link`, as enforced by the transfer cross-check.
- Wizard: for `photos-only`, readiness (`readinessPhotos`) and `photoModel` use **all** layer photos. The acknowledgement key (`exclusionKey`) has no scope. The finding 05 acknowledgement line says every approved placement is considered regardless of FOTO choices. [DeliveryWizard.js](../../src/components/delivery/DeliveryWizard.js#L172)

### Scope semantics

| Scope (step 1, Innhold) | Occurrence statuses included | Acceptance dataset (1 GMI, 2 GML, 2 Ikke) |
| --- | --- | --- |
| Kun bilder valgt for GML (default) | `transfer`, `include` | 2 |
| Alle bilder unntatt Ikke | + `keep-link`, including moved occurrences at the recipient | 3 |
| Alle bilder, inkludert Ikke | every occurrence, as today | 5 |

`exclude` and `not-selected` are treated the same for export inclusion: both count as «Ikke» (D9e). Their distinct underlying FOTO states, labels and decisions are kept and never merged or rewritten. Occurrences in `review` block scopes 1 and 2 with the existing «Krever gjennomgang» explanation, failing closed; scope 3 is unaffected (D9a). All three options are always shown, including for a purely standalone layer (D9d). The scope resets to the default each time the wizard opens and is not saved in the export config (D9c).

Approved explanation text, shown with the option:

- Scope 2: «Bilder merket GMI og GML eksporteres som GML. Eksisterende bildelenker i GMI beholdes.» (D9b)
- Scope 3: «Tar også med bilder som er merket Ikke i FOTO.»

Membership is computed per occurrence from the **captured** delivery snapshot, then intersected with placed occurrences. Counts show distinct photographs and give placements where they differ, following the finding 05 convention. Shared photographs: a photograph's file is included if any of its included occurrences is placed. Only included placements become GML features. The transferred-unplaced confirmation applies only when moved occurrences are in scope, so scopes 2 and 3 only. The scope is wizard draft state. It is captured in the snapshot and never written to FOTO or Rettinger.

### Implementation slices

- **09a — Planner (lib).** Add a pure `deliveryPhotoScope(deliveryChoices, photoSnapshot, scope)` in `deliveryPlan.mjs`. It returns occurrence IDs, photograph and placement counts, «Ikke» placements included, GMI placements included and review occurrences. Add `photoScope` to `captureDeliverySnapshot`. The scope is ignored outside `photos-only`, and an invalid value fails as `invalid-mode`. The photos-only preflight builds with `occurrenceIds`. It fails closed with `photo-scope-mismatch` if the exported placed set is not exactly the expected in-scope placed set. Scope `counts.uniqueImages`. Existing safeguards stay unchanged: stale-plan, transfer verification, GML validation and attachment checksums.
- **09a prerequisite — automatic GML delivery defaults.** Before the default scope is relied on, verify that every supported standalone positioning route turns an untouched unlinked occurrence into a GML inclusion (`photoPositionDefaultsToGml`): EXIF placement at import, GML placement at import, manual placement, and subsequent positioning through the positioning wizard. Cover each route with a test. A route that does not apply the default is reported as a blocker for 09a, not silently worked around in the export scope.
- **09b — Wizard and report.** In Innhold, add a native radio group with `accent-gmi-interactive`, visible labels, dynamic counts and the approved explanation text. When the selected scope includes «Ikke» photographs, add one explicit line naming how many. Put the scope in `exclusionKey` so changing it renews the acknowledgement. Rewrite the acknowledgement and omission lines per scope: scope 1 names GMI and «Ikke» photographs left out, scope 2 names «Ikke» left out and GMI photographs also exported in GML, and scope 3 names «Ikke» included. Scope `readinessPhotos` and `photoModel` so out-of-scope photographs cannot block or warn. Kontroll, the package file list (`deliveryInventory`) and the text report state the scope and its counts from the plan, not from live state.
- **09c — Coverage.** Run the tests listed below.

The shared proposal and the C3b cache stay untouched. Kun GML has no GMI bytes, and the scope must not enter the proposal key.

## Sequencing and targeted regression

Approved order: **08 → 04 → 09a → 09b**. Each is a separate slice with its own completion report. Finding 08 is small and isolated, and starts with its browser reproduction gate. Finding 04 changes shared Rettinger state. Slice 09a starts with the verification of automatic GML delivery defaults.

| Slice | Level | New or updated coverage | Run (`node --test --test-concurrency=1`) |
| --- | --- | --- | --- |
| 08 | Focused | **First:** browser reproduction of the reported order (GMI included → Plassering → GML added → EXIF proposed) and the GML-first control. Unit: automatic EXIF default replaced by a newly added GML and GMI; explicit choice, «Behold alle gjeldende», a current placement and late EXIF preserved. Browser: GMI included → Plassering → GML added → GML proposed. | `photoPositioning*`, `photoPositioningWizard*` (Node), `photoDeliveryDefaults`; browser `photoDeliveryDefaultsUi` plus the positioning wizard UI file |
| 04 | Expanded | Forkast → Angre → Gjør om at any position; Forkast alle undo (if approved); stale refusal; earlier-transfer refusal unchanged; Forkast transfer → Angre → Kun GMI ready with identical bytes and ID (finding 06 cache); FOTO change while discarded → conflict, fail closed; Avbryt and Escape keep history. | `gmiEditSessions`, `gmiEditChangeSets`, `gmiEditWorkspace`, `gmiEditHyperlinkTransfer`, `photoHyperlinkTransferTransaction`, `photoHyperlinkReviewSave`, `effectiveGmiProposal`, `deliveryPlan`; browser `gmiEditDraftGuardUi`, `gmiEditSelectionUi`, `photoHyperlinkReviewWritableUi`; `npm run build` |
| 09a | Expanded | Automatic GML delivery default for each standalone positioning route (EXIF, GML, manual placement, subsequent positioning); synthetic 1 GMI / 2 GML / 2 Ikke fixture → 2/3/5; `exclude` and `not-selected` both left out of scopes 1 and 2 with their states unchanged; `review` blocks scopes 1 and 2 but not scope 3; shared photograph with GMI and GML placements; moved occurrence by scope; unplaced in scope; standalone layer; GMI-associated layer; scope mismatch fail-closed; FOTO decisions unchanged (stateKey before = after); stale after a choice change. | `deliveryPlan`, `deliveryExclusion`, `photoExportPlan`, `photoExportPackage`, `photoHyperlinkTransferExport`, `photoDeliveryIntent`, `photoDeliveryDefaults`; browser `photoDeliveryDefaultsUi` for the positioning routes |
| 09b | Expanded | Approved scope 2 and 3 explanation text; all three options on a standalone layer; scope resets on reopen and is absent from the saved export config; counts, «Ikke» disclosure, acknowledgement renewal on scope change, scoped readiness, Kontroll, inventory and report consistency; 1280×720 and 1366×768 screenshots. | `deliveryWizard`, `deliveryPolish`, `photoExportWizard`, `wizardTransactionContract`; browser `deliveryWizardUi`, `photoExportWizardUi`, `photoExportFlowUi`; `npm run build` |

Full regression is not needed for any single slice. One combined expanded run before the real-file acceptance retest is advisable. Real-file manual acceptance of all three findings remains outstanding.

## Approved decisions (2026-12-01)

- **D4a — approved.** Forkast alle is undoable as one operation and keeps its confirmation.
- **D4b — approved.** Restoring a discarded move after FOTO changed is allowed, the same as today's Gjør om. The existing conflict view and export gates fail closed. There is no up-front refusal.
- **D4c — approved.** Once Forkast is undoable, a single Forkast stays unconfirmed except for the existing dependents warning.
- **D9a — approved.** Occurrences that need review block scopes 1 and 2 with the existing «Krever gjennomgang» explanation. Scope 3 is unaffected.
- **D9b — approved, with wording.** Scope 2 explanation: «Bilder merket GMI og GML eksporteres som GML. Eksisterende bildelenker i GMI beholdes.» Scope 3 explanation: «Tar også med bilder som er merket Ikke i FOTO.»
- **D9c — approved.** The scope resets to the default each time the wizard opens and is not saved in the export config.
- **D9d — approved.** All three options are always shown, including for a purely standalone layer.
- **D9e — approved, clarified.** `not-selected` and `exclude` are treated the same for export inclusion. Their distinct underlying states are preserved.
- **Additional requirements.**
  - Verify automatic GML delivery defaults across every supported standalone positioning route: EXIF, GML, manual placement and subsequent positioning (09a prerequisite).
  - Finding 08 requires a browser reproduction before implementation, because the original manual click order remains unconfirmed (08 gate).

## Assumptions and residual risks

- **Finding 08.** The manual sequence is inferred, not observed. The browser reproduction gate addresses this. If the defect does not reproduce in that order, a second cause must be investigated before any fix.
- **Finding 09.** The default scope relies on every position-acceptance path applying `photoPositionDefaultsToGml`. Placements accepted before B1.1 or through an untested path could stay «Ikke valgt» and be silently left out of scope 1. The 09a prerequisite verifies each supported standalone route, and the counts make any remaining gap visible before download.
- **Finding 04.** Older history tests encode «Forkast is irreversible». Updating them is a deliberate contract change, not a relaxation.

## Verification and Git

- **Passed.** A pure-function probe of `photoSourcePositionChoices` from the session scratchpad, outside the repository (`node f08probe.mjs`), produced the order-dependent result above.
- **Not run (planning only).** Test suites, lint, build and browser checks. No application files changed. `git diff --check` and the report link check are run for this report only.
- **Approval update.** The report was updated in place to record the approved decisions, clarifications and order. No further investigation or application changes were made. `git diff --check` was run after the update.
- **Git.** This report is the only new file. The existing untracked reports were preserved. Nothing was staged, committed, pushed or deployed.
