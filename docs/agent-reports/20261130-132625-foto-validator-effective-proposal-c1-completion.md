# C1 completion for the effective FOTO and Validator proposal

2026-11-30 13:26:25 CET. Implemented against `feature/photo-workspace` at `e0a1f4a`. Scope follows the [approved Release 2.0 plan](20261130-130030-foto-validator-effective-proposal-plan.md) and the subsequent C1–C3 split. The [investigation](20261130-125312-foto-validator-delivery-hyperlink-investigation.md) is preserved.

## Outcome

Validator Foreslått uses the parsed GMI from a verified Samlet preflight when saved GML or exclusion decisions apply. It runs before opening an export wizard and keeps the existing V2 rule. When a keep-link decision is restored, the original link reappears in the effective data. An unready, stale, ambiguous or unsupported preflight leaves the verified Rettinger working copy as the validation basis with explicit readiness feedback. It never applies part of a blocked removal set. The blocker list is keyboard-scrollable and height-bounded. The LOK/TOP diagnostic describes the finding without repeating an instruction to remove links while FOTO is being resolved.

The headless path and delivery packages invoke the same proof and patch path. It uses the original GMI, the current session and the exact FOTO occurrence and reference groups. GML and attachment verification precede removal. The patcher and independent verifiers are unchanged. Both coordinated modes returned the expected bytes in the mixed ownership-move fixture, with the headless SHA-256 matching the GMI unpacked from each ZIP. Delt omitted the staged field correction, and Samlet included it. Existing checks covered Kun GMI and the independent Kun GML med bilder scope.

The observer uses immutable Rettinger sessions, scoped FOTO publications and the current photo export preferences. Superseded work cannot publish, including when decisions change and are later restored. Validator exact-object requests use an opaque proof for the effective dataset and recheck its liveness at resolution. The focused FOTO handoff can open that same basis while existing Rettinger write guards remain in force. Rettinger history still owns corrections and link moves. FOTO still owns its decisions and accepted photos. Neither owner is changed by preflight.

## Changed files

| Area | Files |
| --- | --- |
| Shared proof and public entry | [deliveryPlan.mjs](../../src/lib/delivery/deliveryPlan.mjs), [index.mjs](../../src/lib/delivery/index.mjs) |
| Scope, revision tracking and proof resolution | [effectiveGmiProposal.mjs](../../src/lib/delivery/effectiveGmiProposal.mjs), [gmiValidatorEditing.mjs](../../src/lib/gmiValidatorEditing.mjs), [useEffectiveGmiProposal.js](../../src/components/validation-v2/useEffectiveGmiProposal.js) |
| Validator selection, feedback and focused FOTO review | [page.js](../../src/app/page.js), [FieldValidationSidebar.js](../../src/components/FieldValidationSidebar.js), [ValidationV2Workspace.js](../../src/components/validation-v2/ValidationV2Workspace.js), [PhotoHyperlinkReviewDialog.js](../../src/components/photos/PhotoHyperlinkReviewDialog.js), [deliveryWizard.mjs](../../src/lib/delivery/deliveryWizard.mjs), [diagnostics.js](../../src/lib/validation-v2/diagnostics.js) |
| Targeted regression | [effectiveGmiProposal.test.mjs](../../tests/effectiveGmiProposal.test.mjs), [photoHyperlinkTransferExport.test.mjs](../../tests/photoHyperlinkTransferExport.test.mjs), [photoHyperlinkReviewWritableUi.test.mjs](../../tests/photoHyperlinkReviewWritableUi.test.mjs) |

## Verification

Expanded regression level for a shared delivery and validation change.

- **Internal checkpoint passed.** Before integrating Validator, `node --test --test-concurrency=1 --test-reporter=spec` on `deliveryPlan`, `deliveryExclusion`, `photoHyperlinkTransferExport` and `deliveryWizard` gave **64 passed**. Verified the two coordinated modes with a headless result, independent expected bytes and the ZIP payload.
- **Expanded Node passed.** The same serial command ran the four checkpoint suites plus `effectiveGmiProposal`, `photoHyperlinkTransferIntegration`, `gmiEditHyperlinkRemoval`, `gmiValidatorEditing`, `gmiValidatorSelectionHandoff`, `validationV2WorkspaceInspector`, `validationV2GmiA8`, `validationV2Diagnostics` and `wizardTransactionContract`, each under `tests/` with the `.test.mjs` suffix. **164 passed, zero failed, one skipped.** Cases include three exact FOTO decisions for LOK and TOP, mixed choices, unplaced GML and later readiness, undo/redo/discard, stale file reads, loss of source, draft isolation and rejected stale or forged inspection bases.
- **Production browser passed.** `node --test --test-force-exit --test-concurrency=1 --test-reporter=spec` with `PHOTO_UI_URL` on an isolated build. **46 passed, zero failed, zero skipped.** The four suites were `photoHyperlinkReviewWritableUi` (8), `gmiValidatorSelectionHandoffUi` (12), `gmiEditValidationUi` (8) and `deliveryWizardUi` (18). The C1 case uses actual controls to set and restore a FOTO choice, then opens the exact table and focused FOTO review from a mixed result. Inspected the verified Validator screens at 1280×720 and 1366×768. Logs and screenshots are under `%TEMP%/gmi-c1-20261130-final`.
- **Build and static checks passed.** `npm.cmd run build -- --webpack` in the isolated copy, `npx.cmd --no-install eslint` on changed JS and MJS files, `git diff --check` and relative report links.
- **Initial attempts.** The sandbox blocked the Roboto network fetch and Chromium's DevTools handshake. Built in an isolated temporary copy with the real cached Roboto assets using Next's offline font-response hook and used the approved local browser execution path. Corrected the new browser setup to expand the survey layer after leaving FOTO. No font or browser harness settings changed in the repository.
- **Skipped.** The private-corpus case required `GMI_EDIT_CORPUS`. Full regression, real-file/Gemini acceptance and representative large-survey performance measurement remain C3 work.

## Remaining C2 work and risks

- The effective proposal is enabled in Validator and its focused handoffs. FOTO source matching, append, positioning and confirmation still use their existing association and write paths. C2 must introduce the reverse projection and exact confirmation guards before general FOTO dialogs or writers use composed associations. Preserve origin evidence, accepted photos and undo/redo locks.
- C2 must reconcile the normal Rettinger comparison and table/filter presentation with delivery-derived changes while keeping editor expectations and history on the Rettinger session. The existing focused Validator object table already uses the exact effective data.
- C1 uses the existing page-held FOTO export preferences. C2 must share the confirmed per-survey scope and readiness settings across both export entry points, including locally edited wizard settings and the wizard's acceptance boundary. A shared bound survey with multiple eligible FOTO layers currently falls back with an ambiguity message rather than choosing one automatically.
- C2 must implement the approved defaults and explicit omission acknowledgements. The approved default is Kun GMI for ordinary corrections and ownership moves, and Samlet for a bound delivery with applicable saved GML or exclusion choices. C1 kept the existing mode behavior and used its preview and export proofs for parity comparisons.
- Preflight uses the production file and attachment checks, so large active selections can require substantial local work. This stage suppresses irrelevant refreshes when the captured basis stays live and avoids late publication. C3 must measure latency and resource use on representative surveys.

Git remains on `feature/photo-workspace` at `e0a1f4a`. The two previously untracked reports were preserved and C1 changes are local. Nothing was staged, committed, pushed or deployed.
