# GMI Validator 2.0 styling and UX: Batch 1 completion (U0, U1, U2, U6, U7)

2026-12-02, Europe/Oslo. Agent: Claude Opus 5.5. Implementation of Batch 1 of the consolidated plan [`20261202-103727-v2-final-styling-ux-consolidated-plan.md`](20261202-103727-v2-final-styling-ux-consolidated-plan.md) (§0 records the operator decisions and the four-batch consolidation). Not committed or pushed.

| Check | Result |
| --- | --- |
| Repository / branch / HEAD | `C:/GitHub/gmi-validering-test`, `feature/photo-workspace`, `19c0dfb` (unchanged) |
| Working tree at start | Tracked tree clean; seven untracked report entries (six earlier ones and the plan). All preserved. |
| Testing level | **Expanded** (shared recipes, a global base style and shared history controls), on one fresh isolated production build. No full regression, no repeated manual acceptance (as instructed). |

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## 1. Outcome

| Slice | Delivered |
| --- | --- |
| **U0** `AGENTS.md` standards | Design target (27-inch 2560×1440, readability first); size tokens and the two tiers; density-to-token mapping; control-height and icon-size tokens; labelled history controls; `aria-disabled` instead of native `title`; the global native-control guard; new subsection *Dialogs, wizards and review workflows* (fixed wizard frames, compact completion state, single-step dialogs, no notice-only stop, saved decisions default to «Behold uendret», automatic choices may be confirmed as explicit); new *Wording* subsection (shared count helper, picker format names); verification sizes extended to 1920×1080 and 2560×1440. |
| **U1** Foundation | `globals.css`: type, control, icon, wizard-frame and completion-frame tokens with **Standard = the former values**; one Large-tier block at `(min-width: 1600px) and (min-height: 860px)` that changes only tokens (D3 values); `text-gmi-*` type utilities; the D10 zero-specificity guard (`:where(...)` in `@layer base`) for the teal accent on checkbox/radio/range and the teal focus outline on checkbox/radio. The two Rettinger checkboxes («Tillat manuelt utvalg…», «Erstatt tidligere rettinger…») now carry `accent-gmi-interactive gmi-focus-ring`. |
| **U2** Shared recipes | `.photo-icon-button` base moved from `photoWorkspace.css` to `globals.css` (it is used app-wide) on `--gmi-control`; `.gmi-workspace-close`, `.gmi-map-toolbar-icon-button`, `.gmi-map-services-trigger`, `.layer-card-icon-button`, `.photo-icon-tooltip` and `.gmi-bar-button` on tokens; `PhotoIconButton` icons add `--gmi-icon-step` (0 / 2 px) to the Standard size passed by the call site; one shared wizard-footer button rule on `--gmi-control-footer` replaces three identical rules. |
| **U6** Angre / Gjør om | New `src/components/GmiHistoryButton.js`: visible «Angre» / «Gjør om», `ArrowUUpLeftIcon`/`ArrowUUpRightIcon` app-wide, the shared tooltip, focusable `aria-disabled` unavailability. Used in the Rettinger footer (accessible names «Angre siste retting» / «Gjør om retting» and operation tooltips kept) and the FOTO command bar (names, tooltips and `aria-keyshortcuts` kept). The disabled «Last ned revidert GMI» lost its native `title`; it is now `aria-disabled` with the shared tooltip. |
| **U7** Wording | `src/lib/norwegianCount.mjs` (`plural`) replaces five identical local helpers (`PhotoPositioningWizard`, `PhotoWorkspaceCollection`, `sessionLoss`, two in `deliveryWizard.mjs`, and `counted` in `photoCompletion.mjs`). Every §4.8 string now uses the singular for 1, plus `MapView`'s «linje(r)». «Forkast alle» with one correction reads «Rettingen for laget fjernes». The two «Legacy og AsBuilt» strings name «Skråfoto 2019 (standard) og Norsk Vann AsBuilt 5.2». |

### Values now in effect

| Token | Standard | Large |
| --- | --- | --- |
| `--gmi-font-table / caption / compact / body / heading-sm / heading / title` | 10 / 11 / 12 / 13 / 14 / 16 / 18 px | 11 / 12 / 14 / 15 / 16 / 18 / 20 px |
| `--gmi-control-dense / compact / control / footer`, `--gmi-map-control` | 24 / 28 / 32 / 40, 36 px | 28 / 32 / 36 / 44, 40 px |
| `--gmi-icon-dense / icon / icon-close` (via `--gmi-icon-step`) | 14 / 16 / 20 px | 16 / 18 / 22 px |
| `--gmi-wizard-standard`, `-wide`, `-complete` (consumed in Batch 2) | 1120×800, 1440×900, 560 × ≤640 | 1280×920, 1600×1040, 640 × ≤640 (all capped at viewport − 32 px) |

## 2. What the operator sees after Batch 1 (screenshots)

Folder: [`20261202-112812-v2-styling-batch1-screenshots/`](20261202-112812-v2-styling-batch1-screenshots/). Actual production build (final, after the rebuild), synthetic files, device scale 1. Each view at 1366×768 (Standard) and 2560×1440 (Large): `main-*`, `foto-*`, `foto-edit-*`, `rettinger-*`, `delivery-wizard-*`, `validator-*`. The full set at all four sizes (also 1280×720 and 1920×1080) was inspected and is reproducible with `GMI_TIER_SCREENSHOT_DIR` on `tests/sizeTiersUi.test.mjs`.

At 2560×1440 the screenshots show **only the Batch 1 surface**: map controls, close buttons, layer-card actions, tooltips, the history buttons, the Rettinger download button, table-bar controls and wizard footer buttons follow the Large tier. Module text (sidebars, inspectors, table cells, wizard bodies) is **still Standard size**, and the sidebar is still 380 px. That is Batch 2 (U3a–U3d with D4/D12, U4, U5). Please judge the D3 *control* values from these screenshots, and the D3 *type* values in Batch 2's first screenshots, before its module migration completes, or approve them as initial values now.

## 3. Deviations and decisions within the plan

Observed facts and the reason for each:

1. **FOTO history buttons use `--gmi-control` (32/36 px), not `--gmi-control-compact`.** The FOTO command row's text buttons are 32 px; `AGENTS.md` requires one height per row. Rettinger's history row uses `--gmi-control-compact` (28/32 px) as planned. `.photo-edit-button` now uses `--gmi-control` too (still 32 px Standard).
2. **`.gmi-compact-button`, `.gmi-primary-control` and `.gmi-compact-field` were left without geometry.** They never owned a size; call sites set it with Tailwind utilities. Giving the recipes a size would change Standard. Call sites move to `text-gmi-*` / `h-(--gmi-*)` in Batch 2.
3. **Coherence changes beyond the U2 list**, each Standard-identical: the table selection bar's segmented buttons, «Rediger valgte» entry and mode indicator (`calc` on `--gmi-control-dense`), so the bar keeps one control height; the left map stack offsets (Lagmarkering `top: calc(88px + var(--gmi-map-control))` = 124 px; Street View `left: calc(14px + var(--gmi-map-control))` = 50 px) and the map toolbar row/text buttons (`min-h-(--gmi-map-control)` = 36 px), so the larger map controls do not overlap or mismatch; the FOTO/Rettinger header close columns; the Rettinger download button (36→40 px, 13→15 px). Data Table rows, the 32 px selection column, sticky offsets and `ROW_HEIGHT` are untouched (D4).
4. **The shared wizard-footer rule covers the three wizards that had the duplicate rule** (delivery/export, positioning, import). The FOTO completion hub footer is unchanged until U4 (it never had the fixed rule; including it would change Standard).
5. **The overwrite checkbox's focus**: the plan said the default browser outline showed. In fact `.gmi-batch-inspector input:focus-visible` already drew a teal outline. With `.gmi-focus-ring` added, that module rule now skips `.gmi-focus-ring` controls, so there is exactly one indicator (the teal ring).
6. **The accent/focus browser assertion is in `gmiBatchInspectorUi`**, where the overwrite checkbox is exercised; `gmiBatchRiskGateUi` was run unchanged.
7. **Wording details**: the delivery wizard's GML decision line now names the unit for all three counts («0 plasseringer er valgt …»); the hyperlink-review conflict text uses «Den beholdes» for one. `LayerDataTable`'s local `plural` lookup object (three noun forms) is not a count helper and was left.
8. **The Leaflet layers control `margin-top: 58px`** was kept: at Large the gap below the 40 px toolbar row is 10 px, no overlap (measured).
9. **Narrow FOTO command bar (≤350 px container, e.g. 1024×620 with the inspector open):** the history buttons show their labels without icons, so the bar keeps its former three-row height. The labels, accessible names and tooltips are unchanged; at wider containers the icons show.
10. The plan document gained §0 (operator decisions and batch table); no other report was changed.

## 4. Changed files

**Added:** `src/components/GmiHistoryButton.js`, `src/lib/norwegianCount.mjs`, `tests/designTokensContract.test.mjs`, `tests/sizeTiersUi.test.mjs`, this report and the screenshot folder.

**Modified (application):** `AGENTS.md`, `src/app/globals.css`, `src/app/page.js`, `src/components/LayerHighlightPanel.js`, `src/components/MapPaneToolbar.js`, `src/components/MapView.js`, `src/components/delivery/DeliveryWizard.js`, `src/components/delivery/deliveryWizard.css`, `src/components/gmi-edit/GmiBatchInspector.js`, `src/components/gmi-edit/GmiEditWorkspace.js`, `src/components/gmi-edit/gmiEdit.css`, `src/components/photos/PhotoCaptureMetadataDialog.js`, `src/components/photos/PhotoEditCommandBar.js`, `src/components/photos/PhotoGmlSummary.js`, `src/components/photos/PhotoHyperlinkReviewDialog.js`, `src/components/photos/PhotoIconButton.js`, `src/components/photos/PhotoImportReviewStep.js`, `src/components/photos/PhotoImportWizard.js`, `src/components/photos/PhotoLayerCard.js`, `src/components/photos/PhotoPositioningWizard.js`, `src/components/photos/PhotoWorkspaceCollection.js`, `src/components/photos/photoCollectionPanel.css`, `src/components/photos/photoEdit.css`, `src/components/photos/photoPositioningWizard.css`, `src/components/photos/photoWorkspace.css`, `src/lib/delivery/deliveryWizard.mjs`, `src/lib/photos/photoCaptureTimeInput.mjs`, `src/lib/photos/photoCompletion.mjs`, `src/lib/photos/photoHyperlinkReview.mjs`, `src/lib/sessionLoss.mjs`, `docs/agent-reports/20261202-103727-v2-final-styling-ux-consolidated-plan.md` (untracked; §0 added).

**Modified (tests; each change is commented in place as a deliberate update):**

| Test | Change and reason |
| --- | --- |
| `layerHighlightPanel` | Source pin `top-[124px]` → the token `calc` (still 124 px Standard). |
| `mapPaneToolbar` | Source pin `min-h-9` → `min-h-(--gmi-map-control)` (still 36 px Standard). |
| `photoMapInteractionSlice2` | Layer-card count pin follows the `plural` helper; same counts. |
| `photoCompletion` | Format names in `captureTimeHelp()`. |
| `gmiLinkedTemaUi` | «1 objekter» → «1 objekt». |
| `photoHyperlinkReviewUi` | «2 referanse(r)» → «2 referanser». |
| `photoWorkspaceEditUi` | History selector `.photo-edit-icon` → `.gmi-history-button`; names, `aria-disabled`, tooltips and shortcuts asserted unchanged; **added** visible labels and exactly one height in the command row (the tier values are pinned in `sizeTiersUi`). |
| `gmiBatchInspectorUi` | **Added** computed teal accent, teal focus ring and no second outline for the overwrite checkbox (forced `:focus-visible` via CDP). |

No assertion was removed or relaxed; no fixture, hash or byte/ZIP assertion was touched.

## 5. Verification

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npx --no-install eslint` on all 24 touched JS/MJS source files and the 9 touched/added test files | Clean |
| Node (focused + affected) | `node --test --test-concurrency=1` on `designTokensContract`, `layerHighlightPanel`, `mapPaneToolbar`, `deliveryExclusion`, `deliveryWizard`, `gmiPhotoPlacements`, `photoAppendDuplicates`, `photoCompletion`, `photoHyperlinkTransferExport`, `photoImportLayers`, `photoLoadedGmi`, `photoMapInteractionSlice2`, `photoWorkspace`, `sessionLoss`, `photoHyperlinkReview`, `gmiEditWorkspace`, `gmiEditSessions`, `photoEditSession`, `wizardTransactionContract`, `photoDeliveryPlanning`, `appInfoUiContract` | **327 passed, 0 failed, 1 skipped** (first run: 1 failure, the `photoMapInteractionSlice2` source pin, updated and rerun). Skipped: private-corpus test (`PHOTO_GML_FIXTURE` not set). |
| Production build | `npm run build -- --webpack` in an isolated copy (`%TEMP%/gmi-batch1-build-20261202`, `node_modules` linked) | Passed, Next.js 16.4.5. Only the known Browserslist age warning. The copied `src` and `public` matched the working tree (`diff -rq`); six files were afterwards normalised to CRLF in the working tree only (line endings, no content change). The built CSS contains the tokens, the Large block, the guard and the token utilities. |
| Production browser, run 1 | `node --test --test-concurrency=1` with `PHOTO_UI_URL=http://127.0.0.1:61424` (task-owned `next start`) on 18 deduplicated suites: `shellAccessibilityUi`, `buttonConsistencyUi`, `gmiBatchRiskGateUi`, `gmiBatchInspectorUi`, `gmiEditWorkspaceUi`, `gmiEditDraftGuardUi`, `gmiEditSelectionUi`, `gmiRettingerSidebarUi`, `gmiLinkedTemaUi`, `layerDataTableGeometryUi`, `mapTeardownUi`, `photoMapInteractionSlice2Ui`, `deliveryWizardUi`, `photoWorkspaceEditUi`, `photoDirectionLayerUi`, `photoWorkspaceStacksUi`, `photoHyperlinkReviewUi`, `photoHyperlinkReviewWritableUi`; plus `sizeTiersUi` | 142 tests: **128 passed, 14 failed**, 0 skipped. Failures: (a) `gmiEditDraftGuardUi` timed out on first load waiting for «Lukk Om appen», before any Batch 1 surface; (b) `photoWorkspaceEditUi` 1 subtest, my new one-height assertion pinned 32 px while the suite runs at 1600×900 (Large, 36 px); (c) `photoWorkspaceStacksUi` **real regression**: at 1024×620 the 288 px command bar grew to 245 px (limit 220) because the labelled history buttons wrapped onto their own row; its 9 later subtests failed after it as a result. `sizeTiersUi`: 1 passed. |
| Fixes | | (b) assertion now checks *one* height in the row; tier values stay pinned in `sizeTiersUi`. (c) `photoEdit.css`, narrow container query (≤350 px) only: history buttons keep their labels on the status row and drop their decorative icons; the status basis widened from 84 to 128 px. |
| Production browser, rerun | Same server after one rebuild (src re-synced, `diff -rq` identical): `gmiEditDraftGuardUi` alone; then `photoWorkspaceStacksUi`, `photoWorkspaceEditUi`, `sizeTiersUi` | `gmiEditDraftGuardUi` **10/10 passed** (first-run failure was a one-off load timeout; no change made). FOTO suites and tier suite **37/37 passed**. The 15 suites that passed in run 1 were not rerun: the only later source change is the ≤350 px container rule in `photoEdit.css`, which only the FOTO Edit suites exercise. |
| `git diff --check` | | Clean |

**Deliberately omitted:** the full serial Node suite and the full production-browser suite (reserved for release verification, Batch 4/U10 and release step 5); manual acceptance (not repeated, as instructed); suites whose pinned text has counts above 1 and is therefore unchanged (`photoAppendDuplicatesUi`, `photoLoadedGmiUi`); `gmiEditValidationUi` (its `disabled === false` assertion still holds and `gmiEditWorkspaceUi` covers the unavailable state).

## 6. Remaining risks and acceptance work

- **Operator visual approval** of the D3 control values (screenshots in §2) is the gate for Batch 2.
- The Large tier is a viewport proxy; a 27-inch monitor at 150 % scaling gives a 1707×960 CSS viewport and still gets Large; at 175 % it falls to Standard. Unverified on real hardware.
- `.photo-icon-button` now loads once from `globals.css`. Equal-specificity refinements in `globals.css` (layer-card destructive/selected hover) now deterministically follow the base; module refinements are more specific or later. Covered by `buttonConsistencyUi` and `shellAccessibilityUi`, not by an exhaustive visual sweep.
- Icon growth on Large (+2 px) applies to every `PhotoIconButton`, including fixed-size table icon buttons (26×22); icons fit, and row geometry is unchanged, but these were not screenshotted at Large.
- `gmiEditDraftGuardUi` timed out once on first page load in the long serial run and passed 10/10 alone. Its cause is not established; watch for a recurrence in Batch 4's full run.
- Module text, the sidebar width (D12), wizard frames and completion dialogs remain for Batch 2; S02/S04 for Batch 3.

## 7. Git

Nothing staged, committed, pushed, reset, restored or stashed. Branch and HEAD unchanged. The seven pre-existing untracked report entries are preserved; new untracked: the two source files, two test files, this report and its screenshot folder. Task-owned server on port 61424 stopped (port free); the isolated build copy `%TEMP%/gmi-batch1-build-20261202` is left for reuse and can be deleted. No other process was touched.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
