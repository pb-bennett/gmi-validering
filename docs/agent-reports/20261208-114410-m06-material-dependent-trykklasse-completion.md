# M06 – Material-dependent Trykklasse validation — completion

Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `12788c8` (baseline as specified). The working tree was clean at the start. Nothing was staged, committed or pushed.

## Scope and outcome

Real-world finding (7 December 2026): four SJK water pipes with Trykklasse `C64` received FEIL, because Innmålingsinstruks Vedlegg A lists only PN values.

Outcome:

- `C20, C25, C30, C40, C50, C64, C100` are recognised pressure classes. On an applicable (pressure Tema) pipe, a recognised class is now checked against Material inside the existing hydraulic field policy:

  | Material | Trykklasse | Result |
  | --- | --- | --- |
  | SJK | C-class | OK |
  | SJK | PN-class | SJEKK |
  | Plastic (catalogue polymer family) | PN-class | OK |
  | Plastic | C-class | SJEKK |
  | Other, unknown, missing or invalid Material | C-class | SJEKK |
  | Other, unknown, missing or invalid Material | PN-class | OK (unchanged) |
  | Any | Unrecognised | FEIL |

  Tema applicability and missing-value rules are unchanged: gravity + value is SJEKK, special + any value or none is SJEKK, pressure + missing is SJEKK, and an unresolved Tema is not evaluated. There is no conversion between PN and C, and no case or whitespace repair.
- The four reported pipes now pass. This is verified with GMI bytes parsed by the real parser, in the shared proposal and in the production browser.
- «Regel» keeps the Vedlegg A PN table unchanged and adds a separate table, «Supplerende C-klasser for duktile støpejernsrør (SJK)», with its own source line. «Kilde» lists VA/Miljø-blad nr. 16 as a supplementary source.
- Rettinger offers the C-classes from the same rule domain, so there is no second list. A Material change re-evaluates Trykklasse in object review, Masseendring preview and dry-run, the shared proposal and «Foreslått» Validator data.
- M05 follow-up: (a) hydraulic «Tøm verdi» on a pipe where the Validator does not recommend the field (`NOT_APPLICABLE`) no longer needs manual inclusion; (b) optional but supported point fields are no longer labelled «Gjelder ikke ifølge Validator» when their supplied value is questioned.

## Technical source and its relationship to the instruction (observed)

- Source read on 2026-12-08: <https://www.va-blad.no/kravspesifikasjon-for-duktile-stopejernsror/> (VA/Miljø-blad nr. 16, «Kravspesifikasjon for duktile støpejernsrør», marked «Revidert»; the linked PDF is named `Blad-16-09.10.18.pdf`). It is publicly readable, but Tables 1–4 are images and could not be read as text.
- The blad states that NS-EN 545 applies to ductile iron water pipes. It says that pipes are today classified by «C», the largest allowable continuous operating pressure, and that the pipe shall withstand a PFA of «minst 20, 25, 30, 40, 50, 64 eller 100 bar, avhengig av "C"-verdien». Its DN 300 example uses «C 50» with PMA «PN 16». PN remains the usual term for fittings and for the system pressure class.
- The site notes that VA/Miljø-bladene have not been updated for some time and are gradually being replaced by Norsk Vann's Vannstandard. The C-class list is consistent with NS-EN 545 as cited. The standard itself was not consulted.
- Relationship: Vedlegg A («Kodeverk / Trykklasse», p. 22) lists PN1–PN25 only. M06 treats the C-classes as a supplement from a named engineering source, not as an interpretation of Vedlegg A. The Vedlegg A transcription (`authoritative-value-tables.js`) and the rule's `source` are unchanged. The supplement lives in `supplementary-value-tables.js` and in the rule's `supplementarySource`.
- The class–DN relationship (Table 2) is not visible as text and is **not** validated.

## Rule decisions

1. **C-classes are expected only for `SJK`** («Støpejern, duktilt»). `SJ` (unspecified cast iron) and `SJG` (grey cast iron) follow «other material», so C-class gives SJEKK. NS-EN 545 covers ductile iron only, and SJ cannot be shown to be ductile. *Domain-owner decision invited:* treat `SJ` like `SJK` if older registrations commonly use SJ for ductile mains.
2. **Plastic family = the catalogue's existing polymer family** (`ABS, GRP, GSE, GUP, PE…, PLAST, PP, PVC…`), the same list Ringstivhet uses. It is now one shared constant (`PLASTIC_MATERIAL_FAMILY`, aliased as `RING_STIFFNESS_MATERIAL_FAMILY`). No material codes were added. Because other materials with PN stay OK, as required by «do not unnecessarily change validation for other materials», the plastic and other families currently give identical results. The family is kept explicit for the explanation and for future policy.
3. **Mismatch = SJEKK**, never FEIL. There are two new reason codes, `PRESSURE_CLASS_PN_FOR_DUCTILE_IRON` and `PRESSURE_CLASS_C_WITHOUT_DUCTILE_IRON`, mapped to «gyldig verdi som bør kontrolleres». They have specific Norwegian wording:
   - «n objekter med Material `SJK` har Trykklasse som PN-verdi: … Duktile støpejernsrør angis normalt med C-klasse etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller trykklassen.»
   - «n objekter har Trykklasse som C-klasse uten Material `SJK`: … C-klasser gjelder duktile støpejernsrør etter NS-EN 545 (VA/Miljø-blad nr. 16). Kontroller Material og Trykklasse.»
4. **Material only affects an applicable pipe with a recognised value.** Material is read only when the Validator itself has accepted it (`materialValid`), so an unvalidated Material is never treated as SJK. The missing-value wording keeps its Tema-only context.

## Architecture (reused, not duplicated)

- Policy: `fieldPolicy.js` hydraulic branch (`pressureClassMaterialFit`), with families and the `pressureClassMaterialMismatch` helper in `hydraulicTemaClassification.js`. There is no second evaluator.
- Domain: rule `allowedValues` = Vedlegg A PN + C-classes (`PRESSURE_CLASS_RULE_VALUES`). Rettinger (`fieldValueDomain`) and the Validator field-data table read labels through one helper, `getValueTableRows` (Vedlegg A rows first, then supplementary rows).
- Revalidation on Material change needed no new mechanism. The object validator, the Masseendring before/after diagnostics, the M2 dry-run and the shared proposal all evaluate the complete object or dataset. This is proven by tests.
- Export: no change. The source-preserving patch path writes the exact lexeme. Downloads and proposals were verified with `verifyCellChanges`.

## M05 follow-up (section 3)

**Hydraulic clearing.** M2 eligibility (`evaluateGmiBatchEligibility`) owns the change. A new `clear: true` declaration (overwrite mode only) makes a populated `NOT_APPLICABLE` cell eligible, marked `applicabilityExempt: 'clear'`. `createGmiBatchCorrection` refuses such an eligibility for any non-empty lexeme (`eligibility-clear-mismatch`). `EXPECTED` (special Tema) and `UNRESOLVED` (Tema or Material unresolved) stay manual decisions, because there the Validator cannot say the value is unnecessary. Replace and set remain gated. The ChangeSet's `normallyEligible` records the exemption for audit. The populated-value confirmation, new-FEIL gate, full-control dry-run and manual-override confirmation are unchanged.

**«Gjelder ikke ifølge Validator».**
- *Root cause (observed):* `getDiagnosticApplicability` maps `OPTIONAL_SUPPORTED` point cells (INR × Bredde, PSP × Bredde/Byggemetode, LOK/TOP × Byggemetode) to coverage `NOT_APPLICABLE`. That is right for coverage, since a value is not expected there, but the batch planner read it as "field does not apply".
- *Fix:* the Validator now emits a separate diagnostic fact, `fieldSupport: 'OPTIONAL_SUPPORTED'`. Coverage, statistics and denominators are unchanged. The planner treats such a cell as supported (`applicabilityExempt: 'optional-supported'`), so a questioned value (INR Bredde 10 → SJEKK) appears as its new-SJEKK consequence instead of a manual override. A truly inapplicable cell (STR × Bredde) keeps the gate and the label.
- *Not changed (recommendation):* the Validator «Resultat» value table still gives such rows the qualifier «Ikke aktuelt» (`fieldDataPresentation.contextualQualifier`). The same `fieldSupport` fact could drive a «Valgfritt» qualifier there. This is a wording change on another surface and is left for the wording audit.

## Changed files

| File | Change |
| --- | --- |
| `src/lib/validation-v2/registry/hydraulicTemaClassification.js` | `PLASTIC_MATERIAL_FAMILY` (Ringstivhet alias), `DUCTILE_IRON_MATERIAL_FAMILY`, `DUCTILE_IRON_PRESSURE_CLASS_VALUES`, `pressureClassMaterialMismatch` |
| `src/lib/validation-v2/registry/rules.js` | `PRESSURE_CLASS_RULE_VALUES`, `PRESSURE_CLASS_SUPPLEMENTARY_SOURCE`; rule description, `supplementarySource`, allowed values |
| `src/lib/validation-v2/fieldPolicy.js` | Material fit for a supplied value on pressure Tema |
| `src/lib/validation-v2/contracts.js` | Two reason codes |
| `src/lib/validation-v2/diagnostics.js` | Mapping, wording keys and texts |
| `src/lib/validation-v2/validationRunner.js` | `fieldSupport: 'OPTIONAL_SUPPORTED'` diagnostic fact |
| `src/lib/validation-v2/registry/fieldInformation.js` | `getValueTableRows`; «Regel» texts, supplementary group and source |
| `src/lib/validation-v2/fieldValueDomain.js`, `fieldDataPresentation.js` | Labels from Vedlegg A + supplementary rows |
| `src/data/validation-v2/supplementary-value-tables.js` | New: C-class table with VA/Miljø-blad 16 source |
| `src/components/validation-v2/ValidationV2FieldDetailContent.js` | Value-table source line omits «side» when a source has no page |
| `src/lib/gmi-edit/eligibility.mjs`, `src/lib/gmi-edit/session.mjs`, `src/lib/gmiEditBatchView.mjs` | M2 `clear` eligibility, lexeme guard, audit fields, re-evaluation keeps `clear` |
| `src/lib/gmiFieldBatchPlan.mjs` | Hydraulic clear exemption from M2; optional-supported exemption |
| `docs/validation-v2/validator-v2-v32-manual-decisions.md` | Short dated note that §41/§E are superseded in part by M06 |
| `tests/validationV2PressureClassMaterial.test.mjs` | New: 10 Node tests (Validator, «Regel», Rettinger domain) |
| `tests/gmiPressureClassMaterial.test.mjs` | New: 6 Node tests (proposal, individual corrections, Masseendring, hydraulic clear, export bytes) |
| `tests/gmiPressureClassMaterialUi.test.mjs` | New: production browser test (5 steps) |
| `tests/validationV2GmiV32Batch4.test.mjs`, `tests/gmiEditFields.test.mjs`, `tests/gmiBatchAdvisoryEligibility.test.mjs`, `tests/gmiBatchReplaceClear.test.mjs` | Deliberate contract updates, see below |

Deliberate contract changes (with equivalent or stronger coverage):

- The Batch 4 allowed-values oracle now lists PN + the seven C-classes. The PN-only Vedlegg A list is asserted separately and unchanged.
- The Rettinger domain-label test reads Vedlegg A and supplementary rows.
- M05 «INR Bredde 10 stays gated» is now "not gated, SJEKK consequence visible". STR × Bredde is still asserted as gated.
- «Hydraulic non-applicable populated targets never become automatic clear targets» is now "not-applicable may be cleared; unresolved/special and every replace stay gated". Assertions for unresolved rows, replace and manual approval are retained.

## Verification

Testing level: **Expanded** (shared validation policy, Rettinger batch eligibility, «Regel» UI). Not a full release regression, by request.

| Check | Result |
| --- | --- |
| `node --test --test-concurrency=1 "tests/*.test.mjs"` (after all source changes) | 2736 tests: 2550 passed, 0 failed, 186 skipped (browser suites without `PHOTO_UI_URL`, private corpus, opt-in) |
| Focused re-run after the final edits: the 6 new/updated files plus `gmiFieldBatchPlan`, `gmiBatchRiskGate`, `gmiBatchInspector`, `gmiEditDryRun`, `gmiLinkedTema`, `gmiEditChangeSets`, `gmiEditBatch`, `gmiEditValidation`, `validationV2RulePresentation`, `validationV2FieldDetailExtraction`, `validationV2Diagnostics`, `validationV2IssueGrouping`, `designTokensContract`, `wizardTransactionContract` | 225 tests: 223 passed, 0 failed, 2 skipped (opt-in) |
| Production build: `git clone --shared` of `12788c8` in the session scratchpad, plus the task files, `npm ci --prefer-offline`, plain `npm run build` | **Next.js 16.4.5 (Turbopack)**, compiled successfully |
| Browser (`next start -p 4336`, task-owned, stopped afterwards): `gmiPressureClassMaterialUi` | 1 test, 5 steps passed. Layout of the «Regel» supplementary table measured at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050 and 1707×860 (inside the panel, no page overflow). No runtime exceptions; the source file is unchanged; the downloaded GMI differs only in the two confirmed cells. |
| Browser, serial, related suites: `gmiBatchAdvisoryEligibilityUi`, `gmiBatchReplaceClearUi`, `gmiBatchInspectorUi`, `gmiBatchRiskGateUi`, `gmiBatchFieldValueInputUi`, `gmiTableReviewUi`, `gmiValidatorEditingUi`, `gmiBatchInspectionHighlightUi` | 47 passed, 0 failed, 0 skipped |
| `npx --no-install eslint` on all changed and new JS/MJS files | 0 errors; 1 pre-existing warning (`ValidationV2FieldDetailContent.js:266`, `fieldDataRetry`, identical at HEAD) |
| `git diff --check` | Clean |

The «Regel» screenshots at 1280×720 and 2560×1440 were inspected visually. They were kept in the session scratchpad, outside the repository.

Deliberately omitted: the full browser suite, and the FOTO, Gemini and non-GMI export suites. The export path was not changed. Its integrity is covered by `verifyCellChanges` on the proposal and on the actual browser download.

## Remaining risks, limitations and manual acceptance

- Only synthetic data was used. Manual acceptance should open the 7 December delivery and check that the four SJK C64 pipes show no Trykklasse FEIL, and that «Regel» shows both tables and sources.
- The DN dependence of C-classes (VA/Miljø-blad 16 Table 2) is not validated. The image tables could not be read, and NS-EN 545 was not consulted.
- Domain-owner decisions: SJ/SJG handling (decision 1). Whether a pressure pipe with an unknown or missing Material and a C-class should stay SJEKK (current) or be suppressed until Material is known.
- Recorded for the wording/styling audit, not changed (outside this task's surfaces):
  - The Masseendring risk dialog says «1 utfylte verdier overskrives» (plural after 1; asserted by the existing `gmiBatchInspectorUi`).
  - The Validator «Resultat» value table labels optional-supported rows «Ikke aktuelt».
  - Diagnostic code markers render as literal backticks in «Resultat» and in the dataset finding list (existing convention for every finding).
  - The dataset finding list repeats the dataset-wide group text per object.
  - `rules.js` already contains two `0x16` control bytes in «Innmå\x16lingsinstruks» source strings at HEAD.

## Git status

Modified: the 15 source and doc files and 4 test files listed above. Untracked: `supplementary-value-tables.js`, three new test files and this report. No staging, commit, push or other ref change. The scratchpad clone, its `node_modules`, build output and screenshots are outside the repository.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
