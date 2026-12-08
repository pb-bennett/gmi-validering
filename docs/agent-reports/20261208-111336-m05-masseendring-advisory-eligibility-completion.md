# M05 – Masseendring eligibility for advisory validation findings — completion

Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `dff8058` (release baseline: `20261204-143816-v2-release-candidate-completion.md`). The working tree was clean at the start. Nothing was committed or pushed.

## Scope and outcome

Real-world finding (Vercel Preview, 7 December 2026): Validator reported SJEKK for Bredde on three ANB objects. With «Tøm verdi», Masseendring skipped all three and disabled «Legg til endringer». «Tillat manuelt utvalg utenfor Validatorens anbefaling» then required «Inkluder manuelt» on each object.

Outcome:

- Clearing a field the Validator does not expect (applicability `NOT_APPLICABLE` or `UNRESOLVED`) is no longer treated as an applicability override for ordinary columns. The three ANB objects are included by default and staged with one confirmation, the existing populated-value overwrite gate.
- Writing a value (`Fyll`, `Sett`, `Erstatt`) where the Validator does not expect one is still a manual decision. Manual mode now has one bulk action, «Inkluder n punkter/ledninger manuelt», plus «Fjern manuelle tillegg». The per-object toggles still work, and the manual-override confirmation stays.
- When the Validator's own verdict on the proposed value for the governing rule is PASS, the value is not treated as an override. This covers optional but supported fields, such as INR × Bredde, which the coverage model reports as `NOT_APPLICABLE`.
- The hydraulic fields (SDR, Trykklasse, Ringstivhet) keep M2 eligibility and manual-override semantics unchanged. They benefit from the bulk inclusion action.

## Findings (observed)

1. **Root cause.** `pointFieldApplicability.js` has no cell for ANB × `width`, so its state is `UNKNOWN`. `validationRunner.getDiagnosticApplicability` maps that to coverage `UNRESOLVED`. `fieldPolicy.applicable()` returns SJEKK `APPLICABILITY_UNEXPECTED_VALUE` for a supplied value and PASS for an empty one. The batch planner's `classify()` (`gmiFieldBatchPlan.mjs`) turned every `NOT_APPLICABLE`/`UNRESOLVED` row into a skip reason for **every** operation, including `clear`. So the gate blocked exactly the correction the SJEKK recommends.
2. **Original purpose of the gate.** It came from M2/M5B (`eligibility.mjs`, `20261109-175613-…-manual-override.md`): never batch-*fill* SDR/Trykklasse/Ringstivhet on pipes where the Validator does not recommend the field without an explicit, audited manual decision. The general batch plan (`20261111-092840-…-architecture.md` §6.1, states «Gjelder ikke ifølge Validator» and «Uavklart anvendelighet») carried it over to all governed columns. G6 added `replace` and `clear` (§G6) without revisiting the gate for clearing.
3. **Inverted for clearing.** Clearing an `APPLICABLE` (required) field was already default-included and gated only by the new-FEIL confirmation. Clearing a `NOT_APPLICABLE`/`UNRESOLVED` field is strictly lower risk, but it was the one that was blocked.
4. **Other affected scenarios.**
   - Every point field governed by the point-applicability policy (Kumform, Byggemetode, Kjegle, Bredde, Veggtykkelse, Bunnavstand) on Tema without an approved cell (for example ANB, KMR, SUMP) or with explicit non-applicability (STR, KRN, LOK × Kumform/Kjegle). Removing such values was blocked. Fixed.
   - Optional-supported cells (INR × Bredde, PSP × Bredde/Byggemetode, LOK/TOP × Byggemetode) are reported as coverage `NOT_APPLICABLE`. Filling a valid value there was labelled «Gjelder ikke ifølge Validator» and blocked, although the Validator validates such values normally. Fixed through the Validator-PASS rule.
   - VertikalDimensjon on `S` pipes, Tilkomst on non-KUM and an invalid Tema: a supplied value still gives SJEKK or cannot be evaluated, so writes stay gated (correctly), and clearing is now allowed.
   - Hydraulic clear/replace on non-recommended pipes still requires manual inclusion (M2 owner, invariant §6.4). The bulk action removes the per-object clicks.
5. **Cross-field consequences remain visible.** In the browser fixture, setting INR Bredde without InnvendigUtvendig gives a new FEIL from another rule. It is still listed and still requires confirmation through the new-FEIL gate. The exemption only concerns the governing rule's applicability.

## Design decisions

- **Rule (planner, `classify`).** An applicability assessment becomes a skip reason only if no exemption applies:
  - `clear` on a non-hydraulic column → exempt (`applicabilityExempt: 'clear'`).
  - A write whose governing-rule outcome on the proposed value is `PASS` → exempt (`'validator-pass'`).
  - Hydraulic rows → never exempt (M2 owns them).

  The rule uses the Validator's own verdict (`proposedOutcome`, already computed per object). No applicability policy is duplicated in the edit layer, and `validation-v2` is unchanged.
- **PASS only, deliberately conservative.** A supported field with a questioned value (INR Bredde `10` → SJEKK) stays gated, because a CHECK can also encode an applicability concern (VertikalDimensjon on `S` → `UNUSUAL_VALID_VALUE`).
- **Bulk inclusion, not automatic inclusion.** Values written outside the recommendation still require two explicit acts: the permission checkbox plus «Inkluder … manuelt». They are then confirmed once in the existing «Bekreft manuelt overstyrt masseendring» dialog, which lists every object. Candidates come from `gmiBatchManualCandidates`, which uses the same predicate as the table's per-row toggle, restricted to the current selection. Objects outside the selection can never be included (`buildGmiFieldBatch` still refuses with `stale-selection`).
- **Kept unchanged:** the dry-run («Full kontroll») gate and approval token; the new-FEIL, overwrite, mixed, unvalidated and linked-Tema confirmations; conflict replacement; source-refused, already-empty and operation-mismatch refusals; one ChangeSet per batch (one undo step); source-preserving patch and export verification. The permission and manual set still reset on «Tilbake» or a new preview.
- The exempt rows carry `applicabilityExempt` for tests and audits. No UI text was added for it, because the resolved SJEKK is already shown in the preview counts.

## Changed files

| File | Change |
| --- | --- |
| `src/lib/gmiFieldBatchPlan.mjs` | `applicabilityExemption()` and its use in `classify()`; hydraulic rows pass `{ hydraulic: true }`. |
| `src/lib/gmiBatchInspectorView.mjs` | `gmiBatchManualCandidates(preview, selection)`. |
| `src/components/gmi-edit/GmiBatchInspector.js` | Bulk «Inkluder n … manuelt» / «Fjern manuelle tillegg» in manual mode; manual note wording. |
| `src/components/gmi-edit/gmiEdit.css` | `.gmi-batch-manual-actions` layout (tokens only, compact control height with fallback). |
| `tests/gmiBatchAdvisoryEligibility.test.mjs` | New: 5 Node tests (reported ANB case, mixed applicability and new-FEIL gate, write gating and Validator-PASS, invalid Tema, hydraulic and bulk candidates). |
| `tests/gmiBatchAdvisoryEligibilityUi.test.mjs` | New: production browser test (reported case, bulk inclusion, layout at 7 viewports, undo/redo, verified GMI download). |

## Verification

Testing level: **Expanded** (shared batch planning and inspector UI). Not a full release regression, by request.

| Check | Result |
| --- | --- |
| `node --test` on the new test file plus `gmiBatchReplaceClear`, `gmiFieldBatchPlan`, `gmiBatchRiskGate`, `gmiBatchInspector`, `gmiEditDryRun`, `gmiLinkedTema` and `gmiSelectionProfile` | 79 tests: 78 passed, 1 skipped (opt-in private-corpus performance) |
| `node --test --test-concurrency=1` on `deliveryWizard`, `designTokensContract`, `gmiEditValidationPolish`, `gmiEditWorkspace`, `gmiIndividualSelection`, `gmiR4UxPolish`, `gmiRettingerSidebar`, `validatorRettingerRefinements`, `wizardTransactionContract` and `gmiEditBatch` | 98 passed |
| `node --test --test-concurrency=1` on `gmiEditBatch`, `gmiEditChangeSets`, `gmiEditFields`, `gmiEditSelection`, `gmiEditSessions`, `gmiEditValidation`, `gmiEditProduction` and `gmiEditCorpus` | 122 tests: 119 passed, 3 skipped (private corpus / opt-in) |
| Production build: `git clone --shared` of `dff8058` in the session scratchpad, plus the task files, `npm ci --prefer-offline`, plain `npm run build` (`next build`, Next.js 16.4.5, Turbopack) and `next start` on task-owned port 4331 | Build OK; server stopped afterwards |
| Browser, serial: `gmiBatchInspectorUi`, `gmiBatchReplaceClearUi`, `gmiBatchRiskGateUi`, `gmiTableReviewUi`, `gmiR4UxPolishUi`, `gmiBatchFieldValueInputUi`, `gmiBatchInspectionHighlightUi` | 43 passed |
| Browser: `gmiBatchAdvisoryEligibilityUi` | 4 passed (incl. 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050, 1707×860: action inside the inspector, single-line label, no page overflow; focus ring; no runtime exceptions) |
| `npx --no-install eslint` on the changed and new JS/MJS files | Clean |
| `git diff --check` | Clean |

The screenshots at 1280×720 and 2560×1440 were inspected visually. They were kept outside the repository, in the session scratchpad. The downloaded GMI was checked independently with `verifyCellChanges` against the synthetic original. Only the six confirmed Bredde cells differ, the unselected ANB is unchanged, and the source file on disk is unchanged.

Deliberately omitted: the full Node and browser release suites, and the Validator, FOTO and export suites outside Masseendring. The validation-v2 rules and the export path were not changed.

## Remaining risks and manual acceptance

- Only synthetic data was used. Manual acceptance should repeat the reported case on the real delivery: select the three ANB objects → Bredde → «Tøm verdi». Check that 3 objects change, the confirmation shows «3 utfylte verdier overskrives», «3 SJEKK løst» appears, and undo works.
- The coverage model's mapping of optional-supported cells to `NOT_APPLICABLE` is unchanged in `validation-v2`. The edit layer works around it only through the Validator-PASS verdict. A supported field with a questioned value is still labelled «Gjelder ikke ifølge Validator». This is a recommendation for a later wording or coverage review, not a defect in this task.
- Hydraulic clearing on non-recommended pipes still needs the manual permission (now one bulk action). Revisit with M06 (Trykklasse) if the domain owner wants clearing to be exempt there too. This was not implemented.

## Git status

Modified: the four source files above. Untracked: the two new test files and this report. No staging, commit, push or other ref change. The scratchpad clone and its build output are outside the repository.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
