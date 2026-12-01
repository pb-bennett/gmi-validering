# GMI Validator 2.0 consolidated correctness audit

1 December 2026, 19:17 CET. Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `1c2fd90d514159d4743c80209d58f9e8eb2f5ac4`.

**Ready for operator acceptance. Hold publication.** All failures from the full Node and production Chromium inventories were accounted for. The failed cases passed in targeted verification of the working tree. The corrected build also passed the new cross-workflow checks. Real-file acceptance, hosted verification and authorized version activation remain open. The full inventories ran on the starting application. The corrected application received a fresh build and directly affected regression coverage.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Findings and corrections

| Interaction | Evidence and outcome |
| --- | --- |
| Positioning defaults and explicit choices (08) | Both GMI-first and GML-first propose GML for the unlinked photo. An additional production-browser reproduction chose «Behold alle gjeldende», then undid an unrelated staged GMI source. The next Plassering silently selected GML again. The wizard now keeps its previous review for comparison when undoing or staging source removal. Returning to Plassering rebuilds the candidates and checks their identity. The browser regression passed. |
| Reversible discards and cross-owner history (04 and 06) | Individual and bulk discard restore the original frozen change sets. Restoring the same move reproduces its ID and GMI bytes. Recreating the move requires a new proof. Saving a FOTO choice while a move is discarded can make the restored move conflict. The conflict tests cover export refusal. FOTO retains ownership of its saved choices through Rettinger undo and redo. Existing dry-run and contextual redo tests now check the operation and underlying change-set identity. |
| Automatic GML defaults (09a) | The accepted import EXIF, import GML, later positioning and manual placement paths use the FOTO delivery effect. Explicit destinations survive. Cancellation leaves position and delivery untouched. The earlier manual-placement prerequisite blocker was superseded by the 09a completion and its route tests. |
| Scope and moved placements (09a/09b) | A synthetic review reported five omitted GMI placements where Innhold counted four. It counted a recipient position for an out-of-scope move whose photo had been unplaced. Projection now applies recipient positions only within the selected GML scope. The separate confirmation still controls an in-scope, previously unplaced move. The exact omission-count regression passed. |
| Export draft and acknowledgement (09b) | Returning from «Fullfør opplysninger» reset an explicit all-photos scope. The scope now travels with the existing export draft. Fresh opens still default to GML selections and the scope stays out of saved configuration. The wizard clears superseded confirmations and binds the omission acknowledgement to the current Rettinger session. A production browser test changed a FOTO choice away and back and required a new acknowledgement. The 22-case export-return suite passed. |
| Reviewed plans across owners | A GML-only plan with an associated survey remained live after an omitted field correction changed. The planner now checks that Rettinger session when supplied. An observed stale snapshot stays stale. A two-layer probe also reproduced a ready Kun GMI review reporting zero GML omissions where Innhold disclosed one. With no selected FOTO layer, the snapshot now captures choices from the layers bound to that survey input, tracks their liveness and supplies the reviewed omission counts and adjustment details. The regression verifies unchanged GMI bytes, both transfer and exclusion disclosures, and refusal to reuse a stale plan. |

The scope matrix used one GMI, two GML and two Ikke placements. Its three GML-only packages contained exactly 2, 3 and 5 features with matching attachment paths. The two forms of Ikke keep distinct FOTO states. Selective scopes block unresolved decisions. Shared-image tests check individual feature membership and reuse of one original attachment. Kontroll, inventory and TXT use the reviewed plan. The report is a separate download. Technical image counts now identify their selected scope.

For **Samlet**, the composition tests compare the fingerprint of the actual unpacked GMI with the verified proposal, including a move, FOTO removals and ordinary field edits. **Delt** retains moves and coordinated removals and requires acknowledgement to omit field edits. **Kun GMI** retains FOTO delivery links and exports verified Rettinger changes. **Kun GML** emits photographs and GML with the selected placement scope. Tests cover GMI reparse, attachment bytes, reference ownership, retained infrastructure geometry and byte-exact no-op output. The effective-proposal tests cover identical-input reuse, relevant configuration changes, pending proof replacement and stale inspection rejection. These are synthetic results.

The acceptance criteria and earlier slice evidence are recorded in the [approved plan](20261201-155136-manual-acceptance-findings-04-08-09-plan.md), [04 report](20261201-165930-finding-04-completion.md), [08 report](20261201-164725-finding-08-completion.md), [09a report](20261201-173617-slice-09a-scoped-gml-planner-completion.md) and [09b report](20261201-181013-slice-09b-scoped-gml-wizard-completion.md).

## Verification

Testing level was full regression for the initial audit and targeted verification after corrections. All 299 tracked top-level test files were assigned once to the established Node or Chromium inventory. Node ran from the Git checkout. Chromium ran one file at a time against an isolated production build with installed dependencies and a free loopback port. Standalone browser fixtures used their own harness. One new draft-return assertion was added before its full browser file executed and reproduced the application defect on the original build.

| Run | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Full Node, 213 files | 2,369 | 8 | 14 |
| Full production Chromium, 86 files | 521 | 14 | 11 |
| Corrected working tree, 13 affected Node files | 166 | 1 | 1 |
| Single new Node case after fixture readiness was synchronized | 1 | 0 | 0 |
| Corrected production build, 8 affected Chromium files | 76 | 0 | 2 |

All complete suite totals above had zero cancellations and TODOs. TAP counts a failing parent as well as its failing subtest. Rows from different runs overlap.

- **Full Node failures.** Six files retained assumptions about the previous redo representation, contextual action identity, omission wording or default GML scope. The transfer tests now explicitly select a scope that includes GMI when they test moved recipients. The default-scope case separately verifies the two GML features and zero included moves. The byte, ownership, stale and fail-closed assertions remain.
- **Full Chromium failures.** Five files failed. Two inspector suites expected the older object labels. The import and loaded-GMI suites expected all placements in the default standalone scope. An early readiness failure prevented fixture metadata fills and caused downstream failures in the loaded-GMI file. The export-return file contained both obsolete unplaced-photo expectations and the confirmed scope-loss reproduction. The targeted reruns passed with exact object labels, scope selections, counts, ZIP bytes, XML and report checks.
- **Targeted Node failure.** In the new two-layer test, EXIF was pending when review started and completed during preflight, changing the accepted direction. Rejecting the stale plan was correct. A diagnostic probe recorded both owner states. The fixture now waits for that read and the single case passed. Its stale-plan assertions remain intact. The earlier omission probe and positioning reproduction also failed as expected on the original implementation.
- **Build and static checks.** The restricted initial build could not fetch Roboto. The approved isolated webpack build succeeded, as did the corrected build. Browserslist reported its data-age warning. The three corrected application files matched the source hashes in the tested build. ESLint on affected JS/MJS files and the working-tree and index whitespace checks passed.
- **Skipped.** The full Node skips cover 13 opt-in private/real-fixture cases and one unavailable reference comparator. Full Chromium skipped ten opt-in fixture cases and one development-only case. Targeted skips were private fixture gates. No new dependencies were installed. The successful full suites were not repeated after the repair cycle.

Commands used `npm.cmd run build -- --webpack`, `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit <inventory>`, `node --test --test-concurrency=1 --test-reporter=tap <affected Node files>`, `node --test --test-name-pattern="Kun GMI without a selected FOTO layer" --test-reporter=tap tests/deliveryPlan.test.mjs`, `npx.cmd --no-install eslint <changed JS/MJS>`, and `git diff --check`. The targeted Node files were deliveryPlan, deliveryExclusion, deliveryWizard, deliveryPolish, gmiEditDryRun, validatorRettingerRefinements, photoHyperlinkReviewSave, photoHyperlinkTransferTransaction, photoHyperlinkTransferIntegration, photoHyperlinkTransferExport, effectiveGmiProposal, photoGmiDefaults and wizardTransactionContract under `tests/` with the suffix `.test.mjs`. The exact Chromium filenames and per-file results are in the log manifests below.

## Release disposition

- **Resolved locally.** The prior no-Z profile crash, privacy disclosure updates, standalone hyperlink-review draft loss, repeated attachment reads on unchanged module switches, line-linked FOTO transfer restriction, findings 01–06 as implemented, and the earlier 09a manual-placement blocker have subsequent completion evidence. The filename-download case passed in this run. The historical timeout's cause remains unproven. The cited release reports also record the framework and health-route repairs, stats tracing correction and RPC fallback verification. The cross-spawn follow-up recorded zero production findings at its audit date. This session did not perform a fresh dependency audit. [Earlier release assessment](20261130-190714-v2-release-readiness-audit.md) · [Proposal reuse](20261130-180639-v2-effective-proposal-reuse-completion.md) · [Post-patch regression](20261130-195507-v2-release-verification-stats-tracing.md) · [Tracking fallback](20261130-203800-v2-tracking-rpc-fallback-verification.md) · [Dependency follow-up](20261201-122640-cross-spawn-advisory.md)
- **Release gates still open.** No reproduced application defect remains open from this controlled pass. Operator acceptance on authorized files is outstanding. Hosted Preview configuration, identity, services, logging/retention and release-owner sign-off require separate evidence. The active version is 1.2.0 and 2.0.0 is a draft. Activation, release date and promotion require release authorization. [Release procedure](../development.md) · [Hosted and manual checklist](20261130-100001-v2-r2-regression-completion.md)
- **Later work.** The planned 2.1 user guide, deferred interface polish and general optimization can remain on the backlog. Representative first-use latency and memory should be observed during acceptance. Existing synthetic timings do not establish performance on the operator's delivery.

## Prioritized operator handoff for 2 December

1. **P0 — Establish the baseline.** Use read-only originals and a separate output directory. Record local hashes, infrastructure point/line counts and the object–photo placement ledger. Include a shared photograph, a moved link, both Ikke states and an unplaced photo. Keep identifiers and private file contents out of reports.
2. **P0 — Exercise explicit choices and cancellation.** Repeat GMI-first and GML-first positioning with EXIF available. Choose «Behold alle gjeldende», undo an unrelated staged source, and check the row. Cancel once, then save the intended selection. Check manual placement of an untouched unlinked photo and an explicit opt-out. Compare receipt, FOTO state and placement count.
3. **P0 — Follow the same object across modules.** From a Validator finding, open FOTO, save a mixed delivery decision and a hyperlink move, then check Original and Foreslått in Validator, Rettinger and the table. Forkast, Angre, Gjør om and Forkast alle with both cancel and confirm. Restore one move unchanged and one after a conflicting FOTO edit. Verify the recipient, siblings, conflict message and blocked export.
4. **P0 — Export from both entry points.** Compare the three Kun GML scopes and the distinct photo/placement counts, including the previously unplaced move with and without confirmation. Visit Fullfør opplysninger and return, then close and reopen. Compare Samlet GMI to the verified proposal on the same basis. Check Delt field omissions and Kun GMI retained links. Repeat Kun GMI with two bound photo layers and no selected FOTO layer. Change a relevant choice after review and require a fresh review and acknowledgement.
5. **P0 — Inspect the actual files.** Compare the ZIP directory to inventory and TXT, inspect GML feature identities, coordinates, directions and capture times, and hash each original attachment. Check intended hyperlink/field spans, unchanged geometry and infrastructure counts, and the original hash. Reimport the revised GMI and photo exports in GMI Validator and repeat a revision cycle.
6. **P1 — Finish outstanding acceptance.** Check keyboard navigation, focus, reachable footers and stale/blocked messages at 1280×720 and 1366×768. Record first-use performance on a representative survey. Coordinate authorized Preview checks for WFS/WMS, environment-specific statistics, Testmodus, contact and logging with the release owner.

**Fresh agent session.** Start with the current diff and this report. Preserve the untracked reports. Collect operator outcomes per checklist item, with aggregate counts, hashes or comparisons as appropriate. If an item fails, reproduce that exact transition with synthetic data and run the affected suites. Carry forward the recorded full-run evidence for this candidate. Reassess the necessary regression scope if application code or the release candidate changes.

## Changed files and local evidence

Application files:

- `src/components/delivery/DeliveryWizard.js`
- `src/components/photos/PhotoPositioningWizard.js`
- `src/lib/delivery/deliveryPlan.mjs`

Test files:

- `tests/deliveryExclusion.test.mjs`
- `tests/deliveryPlan.test.mjs`
- `tests/deliveryWizardUi.test.mjs`
- `tests/finding08GateUi.test.mjs`
- `tests/gmiEditDryRun.test.mjs`
- `tests/gmiPhotoAssociationsUi.test.mjs`
- `tests/photoExportReturnUi.test.mjs`
- `tests/photoHyperlinkReviewSave.test.mjs`
- `tests/photoHyperlinkTransferExport.test.mjs`
- `tests/photoHyperlinkTransferIntegration.test.mjs`
- `tests/photoHyperlinkTransferTransaction.test.mjs`
- `tests/photoImportWizardUi.test.mjs`
- `tests/photoLoadedGmiUi.test.mjs`
- `tests/photoWorkspaceEditUi.test.mjs`
- `tests/validatorRettingerRefinements.test.mjs`

New report: `docs/agent-reports/20261201-191711-consolidated-v2-correctness-audit.md`. The original checkout had a clean index and six untracked report entries, including the styling audit's asset directory. All six were preserved. The 18 tracked changes are unstaged. Branch and HEAD stayed at the starting revision, six commits ahead of the local remote-tracking branch. No commit, push, deployment or Git ref change occurred.

**Exact local log root** is `C:/Users/furr_/AppData/Local/Temp/gmi-consolidated-20261201-184739/`. Paths below are relative to that directory.

| Evidence | Files |
| --- | --- |
| Full runs | `node.tap`, `node-files.txt`, `browser/files.txt`, `browser/progress.txt`, `browser/<suite>.test.tap`, `browser/server.log` |
| Initial builds and reproductions | `build.log` (restricted font failure), `build-approved.log`, `omissions-before.tap`, `focused-browser/finding08GateUi.test.tap`, `cross-workflow-before.log` |
| Corrected build and Node | `verification/build.log`, `verification/build-source-hashes.txt`, `verification/node-focused.tap`, `verification/multi-layer-settled.tap`, `verification/cross-workflow-after.log`, `verification/lint.log`, `verification/lint-settled.log` |
| Corrected Chromium | `verification/focused-browser/files.txt`, `verification/focused-browser/progress.txt`, `verification/focused-browser/<suite>.test.tap`, `verification/focused-browser/server.log` |
| Inventory and totals | `run.py`, `verification/run.py`, `summary.py`, `summary.json`. The single settled-fixture rerun is recorded separately from the initial focused totals in the JSON. |
