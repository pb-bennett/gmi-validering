# GMI Validator 2.0 C3b release acceptance preparation

2026-11-30 17:36:41 CET. Branch `feature/photo-workspace`, tested HEAD `de6fad5be285bfb835979f11503c64621d7699fc`.

**Release acceptance remains open.** Switching modules rebuilds an unchanged coordinated proposal and rereads its attachments. This violates the approved reuse requirement and produced multi-second waits in Validator. Delayed work could continue reading attachments, but the stale result never published in the tested race. Real-file download, reimport and recipient acceptance still need sign-off.

Basis: [approved effective proposal plan](20261130-130030-foto-validator-effective-proposal-plan.md), [C1 completion](20261130-132625-foto-validator-effective-proposal-c1-completion.md), [C2 implementation](20261130-135222-foto-validator-effective-proposal-c2-status.md), [C2 verification](20261130-140122-foto-validator-effective-proposal-c2-verification.md), [C3a regression](20261130-163307-v2-c3a-final-automated-regression.md), [C3a targeted repairs](20261130-164321-v2-c3a-regression-repair-blocker.md) and [C3a hyperlink fix](20261130-172502-v2-c3a-hyperlink-review-completion.md). The earlier C3a aggregate failure counts predate the repairs included in this HEAD. There is no new aggregate result in C3b.

## Performance

Measured locally on Windows build 26100, Intel Core i5-10600K, 64 GiB RAM, Node 24.19.0 and Chrome 158.0.8127.37. The browser used a fresh production build of the archived HEAD with external HTTPS requests blocked and Testmodus enabled. Generated surveys and 512 KiB padded PNGs exercise retained file reads, checksums and verified composition at survey and FOTO scale. Node fixtures have one photo-linked LOK per asset, other KUM points, one saved field correction and half the photos ready for GML transfer in Gemini-compatible format. The browser uses mixed geometry and exclusions with the other links kept.

| Node observer workload | Survey / FOTO input | First coordinated proposal | Five saved single-photo changes, median (range) | Three unchanged observer remounts, median (range) | Attachment reads per coordinated run |
| --- | --- | ---: | ---: | ---: | ---: |
| Survey-sized | 5,000 points, 688,793 GMI bytes, 50 photos (25 MiB) | 822 ms | 538 ms (520–618 ms) | 539 ms (505–556 ms) | 74–75 (37–37.5 MiB) |
| Larger FOTO delivery | 12,000 points, 1,666,146 GMI bytes, 200 photos (100 MiB) | 1,839 ms | 1,834 ms (1,481–1,876 ms) | 1,498 ms (1,429–1,659 ms) | 299–300 (149.5–150 MiB) |

Observer timing runs from subscription or decision dispatch through publication. The initial corrections-only **status** took 1.6 and 4.3 ms with zero attachment reads. That timing excludes compiling the correction dataset and running Validator. Coordinated timings include preflight and verified GMI composition. In the mixed GML case, transferred assets are checked both for photo export and for coordinated attachment proof, so bytes read exceed loaded photo bytes.

The production Chrome fixture contained **3,500 points, 1,500 lines, 562,052 GMI bytes and 50 photos (25 MiB)**. One exclusion stayed saved throughout the switching sequence. Each switch used the normal application controls.

| Browser action | Attachment reads | Time from action start |
| --- | ---: | ---: |
| First saved FOTO exclusion, another exclusion, then restore the second link | 49, 48, 49 | Final read at 539, 382, 482 ms |
| First selection of Validator Foreslått | 49 | Coordinated status visible at 8.82 s |
| Three unchanged returns to FOTO | 49, 49, 97 | Final read at 435, 434, 463 ms |
| One unchanged visit to Rettinger | 49 | Final read at 327 ms |
| Three unchanged returns to Validator Foreslått | 49, 49, 97 | Coordinated status visible at 3.26, 3.12, 3.34 s |

A 49-read visit requested 24.5 MiB. Each 97-read window requested 48.5 MiB over 49 distinct attachments. The probe counted repeated reads and did not attribute the extra batch to an individual observer. The longest browser task was 2.96 s on first opening Validator and 2.67 s on a revisit. The FOTO save actions had tasks of up to 229 ms. These browser measurements include all work in their action windows.

These are controlled synthetic samples from one workstation. They do not establish latency on slow storage, on lower-powered hardware or with real EXIF, full survey schemas, shared wrappers, and longer line geometries. Browser timings include navigation, rendering and Validator evaluation alongside preflight. Chrome long tasks are observations across the action window. FOTO read timing ends at the final file-read call and is a lower bound for the complete proposal. Read totals are API bytes processed, not physical disk I/O. The plan specifies reuse but gives no millisecond threshold.

## Invalidation and release findings

- **Confirmed recomputation during navigation.** Each module-scoped watcher starts a new preflight. FOTO and Rettinger attach through separate page subscriptions. Validator attaches through its mounted workspace. A navigation away and back loses the previous observer's proposal even when scope, corrections and saved FOTO choices stayed the same. [Page subscriptions](../../src/app/page.js) · [Validator subscription](../../src/components/validation-v2/ValidationV2Workspace.js) · [Hook lifetime](../../src/components/validation-v2/useEffectiveGmiProposal.js)
- **Stale publication guard passed.** With the first attachment read held, the probe changed a saved choice, reversed it, and restored the same choice before releasing the first read. Both sizes invalidated the earlier issued basis immediately and published exactly one verified result, from the latest operation. Releasing the old work caused another 74 or 299 reads in the one-second observation window. It published neither a proposal nor a blocker. This is wasted work under overlap, with no stale-data failure observed. Original bytes stayed equal in both probes. [Observer guard](../../src/lib/delivery/effectiveGmiProposal.mjs)
- **Unrelated UI changes tested in a mounted module passed.** FOTO row selection and keyboard focus, and Validator viewport resize and search, triggered zero attachment reads. Starting and ending a source draft, plus 20 visibility and rename publications, yielded zero reads and zero proposal transitions in each Node fixture. The Node publication loop still took 121 and 318 ms total, including FOTO store work and scope checks. These cases establish that they skipped expensive preflight, while leaving some synchronous state work. The effect also depends on the entire committed configuration map. A committed map replacement can restart it even when consumed readiness settings are unchanged. Package-name-only commit behavior was identified by source inspection and was not isolated in the browser probe. [Hook dependencies](../../src/components/validation-v2/useEffectiveGmiProposal.js) · [Wizard configuration commit](../../src/components/delivery/DeliveryWizard.js)

Treat unchanged-module recomputation as the performance blocker for sign-off. Keep the stale-publication result and the repeat-read cost distinct when assessing it. The manual checklist below remains open.

## Manual acceptance checklist

Use the same loaded GMI and bound FOTO layer across both export entries. Record build, viewport, mode, outcome, counts and non-identifying verification evidence. Exercise keyboard navigation at 1280×720 and 1366×768, including reachable actions, visible focus, Escape and focus return.

- [ ] **FOTO → Validator and Rettinger.** From a LOK/TOP finding, open the exact object in FOTO. Save GMI → GML with ready evidence, then GML → GMI and GML → Ikke. Before opening export, check Foreslått, Rettinger comparison and the exact-object table show the same delivery changes and FOTO provenance. Original retains its links and FEIL. A retained offending sibling still produces FEIL. A removed occurrence remains accessible in FOTO with its provenance and pose.
- [ ] **Rettinger → FOTO.** Save a Tema or identifier change and move a link to a point object. Reopen source review and positioning. Verify the new label, current recipient and lock against reassociating the original owner. Undo and redo, then verify open reviews refresh or require a fresh confirmation. Cancel an unsaved change and return across modules. Confirm no duplicated placement, resurrected owner or lost accepted photo.
- [ ] **Readiness and stale review.** Pair an unplaced or incomplete GML selection with a valid Ikke selection. Verify the whole coordinated removal is blocked, Foreslått identifies the corrections-only basis and affected occurrences, and no hyperlink FEIL clears on the blocked plan. Complete the required placement or metadata and observe automatic verification. Switch between eligible bound FOTO layers explicitly. Change the basis after review and require a fresh review before save or download. Check that cancelling wizard settings preserves the prior accepted scope and settings.
- [ ] **Export modes from both entry points.** With applicable FOTO decisions, both entries default to Samlet. With field corrections or link moves alone, check the Kun GMI default where applicable. Compare Samlet ZIP GMI bytes with the verified proposal on the same basis, and compare the two entries' payloads. Delt keeps coordinated removals and moves but omits ordinary field corrections with explicit acknowledgement. Kun GMI includes verified Rettinger edits and keeps links affected by FOTO delivery decisions, with an omission acknowledgement when applicable. Kun GML med bilder uses independent inclusion and effective owners, positions and attachments, with no revised GMI. Confirm acknowledgement is renewed after relevant changes.
- [ ] **Real-file delivery and recipient.** On authorized local copies, repeat the original incident and a representative moved/shared-photo case, including point and pipe links where present. Compare original hashes before and after, verify only intended GMI spans changed, and compare attachment checksums and Skråfoto record counts. In the original incident setup, expect five removals, five Skråfoto records, five attachments and 15 field corrections if the same input and choices are used. Reimport the actual ZIP payload and confirm associations, retained siblings, moved owners, positions and read-back in Gemini VA. Keep identifying data out of reports.
- [ ] **Datafangstdato.** Set a fixed Kontrolldato and check both point and line. A valid Datafangstdato before Anleggsår is SJEKK with the construction-year explanation. Future, missing and invalid dates are FEIL. With no separate installation-year issue, the exact five-year anniversary is OK and one day older is SJEKK.

## Verification and Git

Expanded targeted verification for release preparation.

- **Passed.** Fresh isolated `npm.cmd run build -- --webpack` at the requested HEAD. The build emitted a Browserslist advisory.
- **Passed.** `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on `effectiveGmiProposal`, `deliveryPlan`, `photoHyperlinkTransferExport`, `validationV2ContractorRuleCorrections`, `validationV2GmiV32Batch2Completion` and `wizardTransactionContract`. 66 passed, zero failed or skipped. Both local performance probes completed their assertions.
- **Passed.** Serial production Chromium via `PHOTO_UI_URL` with `node --test --test-force-exit --test-concurrency=1`. `photoHyperlinkReviewWritableUi` 8/8, `gmiEditValidationUi` 8/8, `photoHyperlinkReviewUi` 3/3, and unchanged rerun of `deliveryWizardUi` 18/18. No skips.
- **Failed on the first run.** `deliveryWizardUi` passed 17/18. The FOTO-first binding case immediately dereferenced the layer-open button after closing FOTO and received `null` at line 545. The unchanged rerun exercised the automatic and manual binding path successfully. The intermittent result is consistent with a render timing race at that assertion. [Test assertion](../../tests/deliveryWizardUi.test.mjs#L545)
- **Passed.** `git diff --check`, `git diff --cached --check`, and report link and whitespace checks.
- **Omitted.** Full regression, real-file and hosted acceptance, application lint for this documentation-only change, memory profiling and a representative low-powered machine run.

Local evidence is under `%TEMP%/gmi-c3b-20261130-173641/`. It includes `performance-node.log`, `performance-browser.log`, `build.log`, `focused-node.tap`, per-suite browser logs and `deliveryWizardUi-rerun.tap`. The archived HEAD, synthetic inputs and probe scripts remain there for reproducibility. Each loopback server started for this task was stopped.

Repository changes are this report and [AGENTS.md](../../AGENTS.md), which now states the permanent continuity and ownership principles. Application code, tracked tests and Git refs were untouched. All previously untracked reports and their existing directory were preserved. Nothing was staged, committed, pushed or deployed.
