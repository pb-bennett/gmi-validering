# Slice 09b completion report — scoped GML export wizard

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Outcome

Kun GML med bilder now offers «Kun bilder valgt for GML», «Alle bilder unntatt Ikke» and «Alle bilder, inkludert Ikke» in Innhold. All three are available for standalone layers. The wizard opens with FOTO’s GML selections as the default and keeps the scope in the wizard draft. Saving export settings after a download does not persist the scope.

The 09a planner determines membership per occurrence. Innhold shows distinct photographs with accepted positions and gives a separate placement count when it differs. Scope disclosures count placements that could otherwise be exported. An unplaced photograph outside the selected scope does not trigger an omission acknowledgement or enter readiness. In-scope unplaced occurrences are disclosed separately. The first two scopes block on unresolved FOTO decisions. The all scope applies the ordinary export checks. An in-scope move that was unplaced requires its own confirmation to use the verified recipient position. [Approved plan](20261201-155136-manual-acceptance-findings-04-08-09-plan.md) · [09a completion report](20261201-173617-slice-09a-scoped-gml-planner-completion.md)

Returning to Innhold discards the reviewed plan. Selecting a different scope clears the scope and moved-photo confirmations. Kontroll, the package inventory and the TXT report derive their scope and export counts from the reviewed plan. In-scope move summaries use the actual GML features and the moves withheld pending confirmation. Explicit FOTO decisions and Rettinger history remain with their existing owners. The other delivery modes and shared effective proposal cache keep their existing scope and configuration.

## Changed files

- `src/components/delivery/DeliveryWizard.js` and `src/components/delivery/DeliveryInventory.js` add the scope controls, scoped readiness and reviewed inventory facts.
- `src/lib/delivery/deliveryPlan.mjs`, `src/lib/delivery/deliveryWizard.mjs` and `src/lib/delivery/deliveryInventory.mjs` expose scoped omission counts and transfer preview positions, and share the scope wording and reviewed counts.
- `tests/deliveryWizard.test.mjs`, `tests/deliveryWizardUi.test.mjs`, `tests/photoExportWizardUi.test.mjs` and `tests/photoHyperlinkTransferExport.test.mjs` cover the reviewed scope, exact ZIP and GML membership, stale plans, acknowledgements, default reset, scoped readiness and moved-photo details. The existing Rettinger typography assertion now matches the shared undo/redo selector already present at HEAD and still checks the same typography and focus properties.

## Expanded verification

- Passed. `node --test --test-concurrency=1` with `deliveryWizard`, `deliveryPolish`, `photoExportWizard` and `wizardTransactionContract` produced 74 passes, zero failures and zero skips. The synthetic 1 GMI / 2 GML / 2 Ikke fixture yielded exactly 2, 3 and 5 GML features and the matching attachment paths. All reviewed plans became stale after a saved FOTO choice changed.
- Passed. The targeted `photoHyperlinkTransferExport` run for the two Kun GML moved-photo cases and the Kontroll/TXT transfer summary produced 3 passes, zero failures and zero skips.
- Passed. `npm run build -- --webpack` completed in an isolated temporary build directory. ESLint passed on all changed JS/MJS files. The build emitted a Browserslist data-age warning, and Node emitted the module-type classification warning.
- Passed. The serial production browser run of `deliveryWizardUi`, `photoExportWizardUi` and `photoExportFlowUi` produced 39 passes and zero failures on loopback port 53069. Inspected Innhold, Kontroll and Pakke screenshots at 1280×720 and 1366×768. The scope choices and footer were reachable at both sizes, the native radio group supported arrow keys and showed teal focus, and the test server was stopped.
- Skipped. The one private-corpus browser case was excluded by the synthetic-only setup.
- Initial failure and resolution. The first browser run passed 32 cases and failed seven because an unplaced occurrence outside the default scope triggered an acknowledgement and prevented export. The final run verified the correction and the revised scoped omission expectations. The initial Node run also surfaced an old fixture that requested no exportable GML photographs and an obsolete undo/redo CSS selector assertion. The final passing run uses an explicit all scope for that fixture and retains the typography contract.
- Passed. `git diff --check` and the completion report link target checks.

Verbose logs and screenshots are under `%TEMP%/gmi-09b-20261201-180240/`. The selected 09b suites use synthetic fixtures. Full regression and the completed 09a positioning-route verification were outside this run.

## Operator-led real-file acceptance

- Open Kun GML med bilder on a standalone photo layer and on a GMI-associated layer. Confirm the default resets on reopen and compare the three scope counts with the saved FOTO destinations, including both forms of Ikke.
- Export all three scopes from a mixed delivery and compare the TXT report and inventory with the ZIP paths and GML features. Check a photograph shared by several placements, an unplaced occurrence and a moved photo with and without the recipient-position confirmation. Confirm the original GMI and explicit FOTO decisions are preserved.
- Check that a real unresolved FOTO decision blocks both selective scopes and that the all scope can proceed when its ordinary checks pass. Change scope after Kontroll and confirm the previous review and acknowledgement must be renewed as applicable. Inspect or reimport the generated files in GMI Validator.

## Git

Work stayed on `feature/photo-workspace` at `de7757c31fc7dc067679948d24c35194ea6e939e`. The six existing untracked report entries were preserved. Nothing was staged, committed, pushed or deployed.
