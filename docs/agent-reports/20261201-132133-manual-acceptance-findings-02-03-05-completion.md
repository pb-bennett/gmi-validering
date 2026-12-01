# Manual acceptance findings 02, 03 and 05

2026-12-01 13:21:33 CET. Implemented on `feature/photo-workspace` from `aee33ed`.

## Outcome

- **02 — Adjusted photograph delivered in GMI.** The FOTO delivery toggle continues to write only the occurrence's delivery choice. Switching between GMI and GML preserves the accepted position and direction. The inspector warns while GMI is selected. Kontroll and the text report use the same warning for adjusted placements whose links the reviewed GMI retains, including in Kun GMI when it retains a hyperlink marked for GML or Ikke. When Rettinger has moved the link, the export warning identifies the receiving object. The GMI-only review also checks that the saved adjustments used for its warnings are current.
- **03 — Associated object identification.** The inspector shows the associated object immediately below the filename and before the preview. A verified relocation identifies Original and Foreslått separately. Repeated photographs use the existing switcher with object numbers and per-placement choices. Other verified links show their source filenames. The inspector identifies a delivered-away object's relationship as provenance where applicable and removes duplicate Tema and ownership details.
- **05 — Export acknowledgement.** Kun GMI explains retained hyperlinks and the absence of a photo GML or attachments. Kun GML med bilder explains that eligible placements can still be included even if marked Ikke, and identifies any omitted GMI changes. Delt levering names omitted field corrections. Omission copy counts distinct photograph assets and gives the placement count where it differs. The existing requirements to acknowledge and to renew acknowledgement after changes still apply.
- **Capture time.** Kontroll and the delivery report share the same advisory for missing or incomplete capture times in the reviewed GML. The Gemini-compatible profile can still export with the schema gap stated. The standard and AsBuilt profiles still require complete capture times.

Delivery artifacts still use the existing source-preserving composition and verification. No delivery owner or export serialization changed. Finding 04 remains for the next slice.

## Changed files

- FOTO inspection and warning. [PhotoWorkspaceInspector.js](../../src/components/photos/PhotoWorkspaceInspector.js), [photoWorkspace.css](../../src/components/photos/photoWorkspace.css), [PhotoDeliveryControls.js](../../src/components/photos/PhotoDeliveryControls.js), [photoPositionDeliveryPresentation.mjs](../../src/lib/photos/photoPositionDeliveryPresentation.mjs)
- Delivery acknowledgement, review and report. [DeliveryWizard.js](../../src/components/delivery/DeliveryWizard.js), [deliveryPlan.mjs](../../src/lib/delivery/deliveryPlan.mjs), [deliveryWizard.mjs](../../src/lib/delivery/deliveryWizard.mjs)
- Shared capture-time status. [PhotoExportStatus.js](../../src/components/photos/PhotoExportStatus.js), [photoCompletion.mjs](../../src/lib/photos/photoCompletion.mjs), [photoExportReadiness.mjs](../../src/lib/photos/export/photoExportReadiness.mjs), [photoExportRules.mjs](../../src/lib/photos/export/photoExportRules.mjs)
- Focused Node coverage. `deliveryExclusion`, `deliveryPlan` and `photoHyperlinkTransferExport`. Production browser coverage and selector updates. `deliveryWizardUi`, `photoAcceptanceRenderingUi`, `photoDeliveryDefaultsUi`, `photoDeliveryIntentUi`, `photoHyperlinkReviewWritableUi` and `photoLoadedGmiUi`.

## Verification

Expanded targeted verification covered FOTO, Rettinger, the shared proposed GMI and the production export flow.

- **Passed.** `node --test --test-concurrency=1` on `deliveryPlan`, `deliveryExclusion`, `deliveryWizard`, `photoDeliveryDefaults`, `photoDeliveryIntent`, `photoExportRules`, `photoCaptureCompletion`, `photoHyperlinkTransferExport`, `effectiveGmiProposal` and `wizardTransactionContract`. 134 passed. Tests checked byte-identical Kun GMI output when FOTO choices are ignored, preserved position and direction, the receiving object after relocation, exact report diagnostics and existing blocking and stale-source behavior.
- **Passed.** `npm.cmd run build`. Against a fresh production server at `127.0.0.1:32842`, ran `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on the six Chrome test files listed above with `PHOTO_UI_URL` set. 42 passed. After the receiving-object diagnostic refinement, the final build passed the three-file smoke run for `photoAcceptanceRenderingUi`, `photoDeliveryDefaultsUi` and `photoHyperlinkReviewWritableUi`. 13 passed. The production server was stopped.
- **Passed.** Inspected Chrome captures of the adjusted-GMI inspector, relocated association header, Kun GMI acknowledgement and missing-time Kontroll at 1280×720 and 1366×768. The inspector remained scrollable, the object labels wrapped, and the wizard footer remained reachable. Screenshots are in the local temporary directory `gmi-findings-02-03-05`.
- **Passed.** `npx.cmd --no-install eslint` on every changed JS and MJS file, report link checks and `git diff --check`.
- **Failures and skips.** Zero failed or skipped tests in the reported runs. Full regression and real-file manual acceptance were omitted. The acceptance delivery still needs a real-file walkthrough.

The working tree started clean. Changes and this report are unstaged. No commits, pushes or publication actions were performed.
