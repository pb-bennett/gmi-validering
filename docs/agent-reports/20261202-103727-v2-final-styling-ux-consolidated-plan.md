# GMI Validator 2.0: consolidated styling and UX plan (PLANNING DRAFT, NOT IMPLEMENTED)

**Planning and investigation only.** 2026-12-02, Europe/Oslo. Agent: Claude Opus 5.5. No application code, CSS, test, `AGENTS.md` or existing report was changed. No subagents.

| Check | Result |
| --- | --- |
| Repository | `C:/GitHub/gmi-validering-test` |
| Branch | `feature/photo-workspace` |
| HEAD | `19c0dfb` (the manually tested Preview `46f43cb` plus two documentation commits) |
| Working tree at start and end | Clean tracked tree. Six untracked report entries were present and are preserved (`20261125-081855`, `20261125-122023`, `20261128-165647`, `20261128-235629` and its screenshot folder, `20261129-181924`). |
| Added by this task | This report only |

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## 0. Addendum 2026-12-02: operator decisions and batch consolidation

**D1–D12 approved**, with these clarifications:

- The primary desktop design target is a 27-inch 2560×1440 monitor. Readability takes priority over information density.
- The D3 size tokens, the D2 breakpoint and the D12 panel widths are approved as initial values, subject to visual approval.
- Protected Data Table geometry is preserved.
- S04/D9: previously resolved hyperlink reviews default to «Behold uendret». Repeated explicit decisions are unchanged; automatic choices may still be deliberately confirmed as explicit choices.
- D10: the global teal native-control accent and focus rules are explicitly authorised.

**Four batches replace the per-slice sequence in §8** (to reduce session, build, test and reporting overhead; every slice's detailed requirements and acceptance criteria in §8 still apply):

| Batch | Slices | Scope |
| --- | --- | --- |
| 1 | U0, U1, U2, U6, U7 | Design foundation, shared controls, history buttons and wording. **Implemented:** `20261202-112812-v2-styling-batch1-completion.md` |
| 2 | U3a–U3d, U4, U5 | Application-wide styling, wizard frames and completion dialogs. Starts after operator approval of the Batch 1 screenshots |
| 3 | U8, U9 | Interaction improvements (S02, S04) |
| 4 | U10 | Final styling verification |

Each batch runs its combined targeted tests on one fresh production build and produces one consolidated report.

## 1. Executive summary

- **The 28 November audit is almost entirely implemented.** S1 (package tree and confirmation), S2 (active-row model), Batch A (S3, S4, S7) and Batch B (S5, S6, most of S8) shipped between `f85e571` and `d3c6ffd`. `AGENTS.md` already records the palette, button hierarchy, segmented controls, row states, close controls and native accent rule (§2). That work does not need repeating.
- **The new work is mostly about size, not colour.** The design system has colour tokens and recipes but **no tokens for type size, control height, icon size or dialog/wizard frames**:
  - the source uses 17 distinct font sizes from 8 px to 22.5 px, with roughly 450 hard-coded px declarations next to about 400 rem-based Tailwind sizes;
  - button heights in CSS span 20–44 px in 10 different values;
  - the five wizards use four different frame sizes.

  This is the common root of S01 (readability on 27-inch monitors) and S06 (wizard dimensions), and much of S03.
- **S06 has a concrete defect.** `deliveryWizard.css:73` makes only «Pakke / Last ned» `95dvh` tall. Earlier steps are capped at `min(94dvh, 760px)` (`photoExportWizard.css:4`). At 1366×768 the jump is 8 px. On a 2560×1440 monitor it is about 475 px. That matches the operator report.
- **Two findings change interaction, not just appearance: S02 and S04.**
  - **S02:** after «Ta med kilden» a GML source stays on Koblinger, while GMI advances (`PhotoPositioningWizard.js:282-291`).
  - **S04:** the hyperlink review marks only Rettinger transfers as saved. A FOTO delivery choice (GML/Ikke) saved earlier is not shown as saved. Re-selecting the same outcome is counted as a new delivery change, saved again and listed in the receipt (`photoHyperlinkReview.mjs:290-367`).

  Both need explicit decisions (D8, D9) and expanded verification.
- **Checkboxes are compliant but fragile.**
  - Every native checkbox, radio and range in `src` has `accent-gmi-interactive` or sits under a scoped accent rule (static scan, §4.7).
  - The overwrite approval «Erstatt tidligere rettinger …» (`GmiBatchInspector.js:389`) is teal only through `.gmi-batch-inspector input`. It has no class of its own and no `gmi-focus-ring`. Its keyboard focus is therefore the browser default.
  - There is still no global guard (`AGENTS.md` says so explicitly).
- **Recommended approach for S01: two size tiers.**
  - Introduce size tokens with a **Standard tier equal to today's values**. The accepted 1280×720 and 1366×768 layouts and their geometry contracts keep their computed sizes.
  - Add a **Large tier for viewports of at least 1600×860 CSS px**, which is where 27-inch and 32-inch monitors at 100–125 % scaling land. It raises text about two steps, along with control heights, icons and wizard frames.
  - Migrate modules onto the tokens in slices.
  - The root font size is not changed, so the existing `AGENTS.md` rule holds.
- **Plan: 11 slices** (§8), behind one decision gate (§6). The quick, low-risk wins come first: standards, foundation tokens, Angre/Gjør om, wording, wizard frames and completion dialogs. The two interaction slices follow, then the module-by-module typography migration. Full regression remains reserved for release verification.

## 2. Reconciliation with the 28 November audit

| Audit item | Status at `19c0dfb` | Evidence |
| --- | --- | --- |
| A, C ZIP tree and duplicate confirmation (S1) | **Done** (D5 applied), icon alignment follow-up done | [S1](20261129-002134-v2-final-styling-s1-export-package.md), [alignment](20261129-085458-s1-export-package-icon-alignment.md) |
| E stale active row; D2 active fill | **Done, superseded**: active toggle model, darker turquoise `--gmi-table-active-fill` | [S2](20261129-092257-s2-batch-inspection-highlight.md), [S2 follow-up](20261129-103007-s2-active-row-batch-simplification.md) |
| B Lagmarkering, ruler, D FOTO wording, F Pass→OK, SA-03/04/05/06/08/09/16/18 | **Done** (Batch A) | [Batch A](20261129-110806-v2-batch-a-ui-consistency-completion.md) |
| SA-01 golden SJEKK, SA-02 Topplok, SA-10/11/13/14/15 (partly), SA-17, `AGENTS.md` standards (old S5), Karttjenester | **Done** (Batch B) | [Batch B](20261129-135809-v2-batch-b-styling-map-services-completion.md); `globals.css:7-35` |
| SA-12 hand-drawn SVG/glyphs | **Partly done.** Remaining: `▸/▾` in `photoPositioningWizard.css:29-30`; legacy SVG in StatsModal, InclineAnalysisModal, Tooltip3D | Batch B "Deferred"; [C] |
| Status literals in module CSS | **Partly done.** Hex literals remain: `photoWorkspace.css` 67, `gmiEdit.css` 34, `photoImageViewer.css` 33, `photoPositioningWizard.css` 17, `photoEdit.css` 15, `photoCompletion.css` 10, `photoCollectionPanel.css` 10. Several are warning/success browns and greens (`#875400`, `#6b4300`, `#245d41`, `#fff7e6`, `#d9a441`) | [C] |
| SA-07 native `title` | **Partly done.** `title` remains on «Last ned revidert GMI» when disabled (`GmiEditWorkspace.js:432`) and on the WMS opacity range (`LayerManager.js:217`). There are 120 `title=` attributes in JS in total; most expose truncated values, which the rules allow | [C] |
| SA-19 Kontakt, SA-20 close sizes, SA-21 keyboard help, SA-22 status case, SA-23 `--color-*` block, F23 dialog radii | **Deferred** (P3). `--color-*` block still at `globals.css:295-307`; `.gmi-edit-dialog` still 8 px radius with hex border (`gmiEdit.css:155`) | [C] |
| "General dialog/typography overhaul" | **Deferred by Batch A and B**. This plan picks it up as S01/S06 | Batch A/B reports |

The legacy review's FOTO items (S02 transition, metadata copy) and the acceptance report's S01–S06 and plural notes are new; they are covered in §4.

## 3. Current design-system inventory (what to reuse)

**Present and approved (keep):** the `--gmi-*` palette and validation tones (`globals.css:7-35, 204-230`); recipes `.gmi-elevated-surface`, `.gmi-compact-button` (hover, pressed, disabled), `.gmi-focus-ring`, `.gmi-compact-field`, `.gmi-selected-control`, `.gmi-primary-control`, `.gmi-workspace-close`, `.gmi-map-toolbar-icon-button` and `.gmi-map-services-trigger`; the FOTO theme scope (`photoTheme.css`) with teal forward actions and token-mixed hover/pressed states; components `PhotoIconButton`, `GmiConfirmDialog`, `GmiSeverityIcon`, `useModalDialog`, `BrandWordmark`; the shared wizard frame classes `.photo-collection-dialog`, `-frame`, `-header`, `.photo-import-steps`, `-heading`, `-step-body` and `-footer`, used by four of the five wizards.

**Missing (the gap this plan closes):**

| Dimension | Today | Consequence |
| --- | --- | --- |
| Type size | 17 sizes. CSS: 61× 12 px, 57× 11 px, 27× 13 px, 24× 10 px, 9× 11.5 px, 4× each of 12.5/10.5/9 px. JS: 213 `text-xs`, 161 `text-sm`, 93 `text-[10px]`, 73 `text-[11px]`, 8 `text-[9px]`, 2 `text-[8px]`. `gmiEdit.css` alone has 57 declarations ≤ 11 px | No single place to raise readability; half-pixel sizes render inconsistently |
| Control height | 20, 22, 26, 28, 30, 32, 34, 36, 40, 44 px in CSS; Tailwind `py-1`/`py-1.5`/`py-2` in JSX | Button rows of different heights across modules (S01, S06) |
| Icon size | `size={12|14|16|…}` props per call site | No way to scale icons with text |
| Wizard frame | Import, positioning, completion hub: `94vw ≤ 1500 × 94dvh`. Delivery/export: `≤ 1080 × min(94dvh, 760)`, Pakke `95dvh`. Hyperlink review: `≤ 1240 × 100dvh − 32`. Metadata: `620 × ≤ 760`. Confirm: `460`/`560`, 8 px radius | S06 inconsistency and the Pakke jump; completion states sit in full-size frames (S03) |
| Footer buttons | `height: 40px` declared three times (`deliveryWizard.css:92`, `photoPositioningWizard.css:94`, `photoCollectionPanel.css:67`) | Duplicate rules drift |
| Plural helper | Four local helpers (`PhotoPositioningWizard.js:58`, `PhotoWorkspaceCollection.js:21`, `sessionLoss.mjs:3`, `LayerDataTable.js:1161`), plus `count()` in `deliveryWizard.mjs` and the regex `singularCopy` in `photoCompletion.mjs:27` | Many strings bypass all of them (§4.6) |

## 4. Findings and recommendations

Evidence: **[M]** operator finding (manual acceptance report), **[C]** confirmed in source at `19c0dfb`, **[R]** carried from a cited report. **Visual** means presentation only. **Interaction** means behaviour or navigation changes that can affect accepted functionality.

### 4.1 S01: readability on large monitors (visual, broad) [M][C]

**Cause.** A 27-inch 2560×1440 panel has about 109 ppi; a 32-inch panel at the same resolution has about 92 ppi. The same 11 px CSS text is about 16 % physically smaller on the 27-inch panel. Most workspace text is 10–12 px (§3). CSS cannot detect physical size. Viewport size is the only reliable proxy.

**Options considered:**

| Option | Assessment |
| --- | --- |
| A. Raise all sizes everywhere | Breaks the accepted laptop layouts (1280×720, 1366×768) and their geometry contracts; large blast radius. Not recommended. |
| B. Change the root font size in a media query | Scales only the rem-based half of the code base; contradicts the `AGENTS.md` rule. Not recommended. |
| C. CSS `zoom` on the shell | Leaflet hit-testing and tile sharpness risk. Not recommended. |
| D. User setting «Visningsstørrelse» | Adds UI and persisted state; useful later as an override. Defer (post-release). |
| **E. Size tokens with two tiers (recommended)** | Standard tier = today's values (laptop contracts unchanged). Large tier at `(min-width: 1600px) and (min-height: 860px)` raises text, controls, icons and frames. One switch point, measurable, reversible. |

**Proposed token scale (D3, values for approval):**

| Token (new) | Use | Standard | Large |
| --- | --- | --- | --- |
| `--gmi-font-table` | Data Table cells and table bar | 10 px | 11 px (rows stay 28 px; D4) |
| `--gmi-font-caption` | meta, badges, hints, compact counts | 11 px (floor; replaces 8, 9, 10.5 px outside the table) | 12 px |
| `--gmi-font-compact` | sidebars, inspectors, toolbars, panels | 12 px (replaces 11.5/12.5) | 14 px |
| `--gmi-font-body` | wizard and dialog body | 13 px | 15 px |
| `--gmi-font-heading-sm` | section headings, h4 | 14 px | 16 px |
| `--gmi-font-heading` | step headings, h3 | 16 px | 18 px |
| `--gmi-font-title` | dialog and wizard titles, h2 | 18 px | 20 px |
| `--gmi-control-dense` | table bar, layer-card actions | 22–26 px (kept per recipe) | +4 px |
| `--gmi-control-compact` | workspace buttons, fields | 28 px | 32 px |
| `--gmi-control` | standard buttons, icon buttons, close | 32 px | 36 px |
| `--gmi-control-footer` | wizard footer actions | 40 px | 44 px |
| `--gmi-map-control` | map icon toolbar | 36 px | 40 px |
| `--gmi-icon-dense` / `--gmi-icon` / `--gmi-icon-close` | icons in dense rows / standard / dialog close | 14 / 16 / 20 px | 16 / 18 / 22 px |

Notes:
- **Icons:** Phosphor sets `width` and `height` attributes, which CSS overrides. Recipe classes can therefore size `svg` from the tokens, without changing every `size=` prop.
- **Table (D4):** keep `ROW_HEIGHT = 28` (`LayerDataTable.js:46`) and the 32 px selection column. 11 px fits a 28 px row. A 12 px / 32 px row needs JS geometry changes to a protected surface; defer it.
- **Space (S01 "increase available space"):** on the Large tier, the default sidebar width grows from 380 to 440 px (`page.js:131`, D12). The Rettinger inspector clamp becomes `clamp(400px, 30vw, 680px)`. Wizard frames grow (§4.6).
- **Interim workaround (not verified here):** browser zoom (Ctrl +) to 110–125 % maps a 2560-px panel to a CSS viewport of 2048–2327 px. That is well above the verified laptop sizes. It can be suggested to operators now.

**State?** None. **Risk:** wide visual change. It is contained by keeping Standard equal to today and migrating in slices with computed-size checks.

### 4.2 S02: redundant Koblinger stop after a GML source is accepted (interaction) [M][C][R]

- **Current:** `includeSource()` stages the reviewed source. It advances to «Plassering» only when `kindOfSource === 'gmi'` (`PhotoPositioningWizard.js:290`). A GML source stays on Koblinger with «… er tatt med i endringene.», and the user must press «Neste».
- **Recommendation (D8):** after successful staging, call the existing `positions()` for GML as well. Announce the staged source in the existing footer `role="status"` line. The current step-2 notice is not rendered on step 3.
- **Keep unchanged:**
  - error feedback (staging or `positions()` failure stays on Koblinger with the error);
  - Back navigation to Koblinger and Kilder, where per-source «Angre» still exists;
  - capture-time choices, which are staged with the source;
  - the draft ticket, «Kontroll» and «Lagre endringer»;
  - Avbryt and Escape discard (with confirmation);
  - EXIF yielding to GML while explicit choices stay protected (finding 08).
- **No other redundant transition was found.** `nextFromSources()` already skips Koblinger when no review is pending, and the step list hides Koblinger when unused (`:225-227`). The delivery wizard steps each have their own purpose.
- **Tests to retarget (explained contract change):** `photoGmlCaptureApprovalUi`, `photoPositioningUi` and `tests/helpers/photoSourceWorkflow.mjs`, wherever they click «Neste» after staging a GML. Plus `wizardTransactionContract`.

### 4.3 S03: compact, centred, content-adaptive completion dialogs (visual; small DOM attribute) [M][C]

- **Current:**
  - Positioning «Endringer lagret» renders a short checklist inside a `94vw × 94dvh` frame (`:498-499`).
  - Hyperlink review «Lagret i FOTO/Rettinger» renders inside the `1240 × (100dvh − 32)` frame (`PhotoHyperlinkReviewDialog.js:449-450`).
  - On a large monitor both leave a few lines in a mostly empty dialog.
- **Recommendation (D6):** a shared completion state on the **same** `<dialog>`, so focus, the transaction contract and «the wizard then shows what was saved» are unchanged.
  - A data attribute switches the frame to `width: min(560px, 100vw − 32px)` (640 px on Large), `height: fit-content`, `max-height: min(640px, 100dvh − 64px)`.
  - The body scrolls; header and footer stay fixed. The native dialog's `margin: auto` keeps it centred.
  - The footer has one primary «Lukk», plus the existing contextual action where one exists («Kontroller i Validator»).
  - No animation (or animation only without `prefers-reduced-motion`).
  - Positioning already sets `data-saved`. The hyperlink review needs a `data-receipt` attribute.
- **Not changed:**
  - The delivery wizard «Nedlastingen er startet» stays inside «Pakke / Last ned»: the package details and report download remain relevant there (accepted S1).
  - FOTO import completion remains a workspace notice (`page.js:626`), which is already compact.
- **Tests:** `photoPositioningUi`, `photoHyperlinkReviewWritableUi` and `photoGmlCaptureApprovalUi` read the receipt by `data-positioning-receipt` / `.photo-link-receipt`, which are kept. Add bounding-box assertions (centred within 1 px, height below max for short receipts, scrollable for long ones).

### 4.4 S04: previously resolved hyperlink decisions (interaction + model) [M][C]

- **Current:**
  - `detectPhotoLinkReview` marks a group `saved` only for Rettinger transfers (`photoHyperlinkReview.mjs:185`). Those show «Lagret i Rettinger: …» and cannot be re-selected (`:262`, `:316`).
  - Saved **FOTO delivery choices** (GML/Ikke from an earlier review or the inspector) are not identified as saved on the group, in the list or in Kontroll («Allerede lagret i Rettinger (n)» covers transfers only, `PhotoHyperlinkReviewDialog.js:113-116`).
  - If the user re-selects the outcome the occurrence already has, `deliveryOutcomeIssues` accepts it, because the option is active rather than disabled (`photoDeliveryChoice.mjs:75-79`). `photoLinkReviewProgress` then counts it in `deliveryOutcomes` (`:359`), so it is saved and listed in the receipt as a change.
- **Recommendation (D9):**
  1. **Model, read-only.** Add each group's current FOTO delivery status and provenance (`explicit`/`userChosen`) from the existing `model.delivery.byPhotoId[occurrencePhoto.id]`. Do not write to FOTO.
  2. **Unchanged rule.** A decision whose outcome equals the current status **and** whose current choice is already explicit or user-chosen is classified `unchanged`. It is shown as «Allerede lagret i FOTO: Lever som GML». It is not counted in `deliveryOutcomes`, not sent to the save plan and not listed in the receipt. If it is the only selection, the existing `no-changes` blocker applies.
     - If the current equal status is **automatic**, today's behaviour stays: saving makes it an explicit choice. Label it «Bekreft automatisk valg» rather than presenting it as a new destination.
     - This keeps finding 08's explicit/automatic protection intact; D9b confirms it.
  3. **Presentation.** A «Lagret» tag (text plus icon, not colour alone) on saved groups in the list and detail. Kontroll's section becomes «Allerede lagret» with two sub-lists, «Flyttet i Rettinger» and «Leveringsvalg i FOTO». The receipt lists only real changes.
- **First step in the slice:** reproduce with the existing writable review fixture, saving GML and then reopening. Also check whether the operator's "previously resolved" also refers to Validator S_HYPERLINK rows that persist after a FOTO decision. If so, record it and decide separately; the Validator rule owner is not changed in this plan.
- **Risks:** coupled two-owner save (`photoHyperlinkReviewSave.mjs:94-116`), the proposal cache and finding 01 acceptance. Mitigation: the save planner input only shrinks (unchanged decisions are filtered out). Owners, rollback and basis checks stay untouched.

### 4.5 S05: Angre/Gjør om visibility (visual + control type) [M][C]

- **Current:**
  - Rettinger footer: two icon-only `PhotoIconButton`s with `ArrowArcLeftIcon` and `ArrowArcRightIcon`, 32 px round and borderless. They are named «Angre siste retting» and «Gjør om retting» only through `aria-label` and tooltip (`GmiEditWorkspace.js:425-428`). The download button beside them has a native `title` (`:432`).
  - FOTO «Juster plassering og retning»: icon-only `ArrowUUpLeftIcon`/`ArrowUUpRightIcon` with an 8 px-radius border (`PhotoEditCommandBar.js:86-89`).
  - The icon pairs differ between the two modules.
- **Recommendation (D7):**
  - Visible labelled secondary buttons «Angre» and «Gjør om», with a leading icon. Use one icon pair app-wide: `ArrowUUpLeftIcon`/`ArrowUUpRightIcon`, the conventional undo/redo shape.
  - Use `.gmi-compact-button` with a `--gmi-border-strong` border at `--gmi-control-compact` height.
  - Keep the existing behaviour, including:
    - tooltips naming the operation (`historyLabel`);
    - `aria-disabled` focusable unavailability with the explanation tooltip;
    - `aria-keyshortcuts` in FOTO;
    - the contextual notice links;
    - «Forkast alle» as the red destructive link at the end of the row.
  - Replace the download button's `title` with the shared tooltip or `aria-describedby`.
  - A labelled control needs a component variant (`PhotoIconButton` with visible text, or a small `GmiHistoryButtons`). Reuse `usePhotoIconTooltip` for the operation tooltip.
- **Space check:** the Rettinger sidebar defaults to 380 px. «Angre» + «Gjør om» + «Forkast alle» at 12 px need about 260 px. The FOTO command bar is 760 px. On narrow maps the existing `photo-edit-long` pattern can hide the second word while keeping the accessible name.
- **Accessible names:** 22 test files pin the current names («Angre siste retting», «Gjør om retting», «Angre», «Gjør om»), for example `gmiEditDraftGuardUi`, `gmiEditSelectionUi`, `gmiBatchInspectorUi`, `photoWorkspaceEditUi`, `photoDirectionLayerUi`, `photoHyperlinkReviewWritableUi` and `buttonConsistencyUi`. Keep the existing accessible names and show the short visible text. Each name contains its visible label, so WCAG 2.5.3 is met and the tests need no change.

### 4.6 S06: consistent, responsive wizard dimensions (visual) [M][C]

**Current frames:**

| Wizard | Frame | At 1366×768 | At 2560×1440 (≈ 1300 px tall viewport) |
| --- | --- | --- | --- |
| Import (`PhotoImportWizard`) | `94vw ≤ 1500 × 94dvh` | 1284 × 722 | 1500 × 1222 |
| Positioning | same | 1284 × 722 | 1500 × 1222 |
| FOTO completion hub (task hub) | same | 1284 × 722 | 1500 × 1222 |
| Delivery/export (Rettinger and FOTO adapters) | `≤ 1080 × min(94dvh, 760)` | 1080 × 722 | 1080 × 760 |
| ↳ Pakke / Last ned | `95dvh` | 1080 × 730 | **1080 × 1235** |
| Hyperlink review | `≤ 1240 × 100dvh − 32` | 1240 × 736 | 1240 × 1268 |

**Recommendation (D5):** two frame tokens, fixed `height` (not `max-height`) across all active steps, with only the step body scrolling:

- `--gmi-wizard-standard`: delivery/export and positioning. `min(1120px, 100vw − 32px) × min(800px, 100dvh − 32px)`; Large tier `min(1280px, …) × min(920px, …)`.
- `--gmi-wizard-wide`: import (gallery), hyperlink review (three columns) and the completion hub. `min(1440px, 100vw − 32px) × min(900px, 100dvh − 32px)`; Large tier `min(1600px, …) × min(1040px, …)`.
- The completion state uses the compact frame (§4.3). Single-step dialogs keep content-sized frames (metadata 620 px, confirm 460 px), restyled to the 16 px dialog radius and tokens.
- Remove `.delivery-wizard[data-delivery-step=package]` height. The package tree scrolls inside the fixed body.
- Consolidate the three footer button rules into one `.photo-import-footer` rule using `--gmi-control-footer`.

At 1366×768 the standard frame is 1120 × 736, against today's 1080 × 722. The footer stays reachable, and the existing `max-height: 750px` compaction rules stay.

**Tests:** `deliveryWizardUi` (all four modes at both laptop sizes), `photoExportWizardUi`, `photoExportLayoutUi`, `photoPositioningUi`, `photoImportWizardUi`, `photoHyperlinkReviewUi`. Add one measurement case: dialog height identical on every step, including Pakke and the done state, at 1280×720, 1366×768 and 1920×1080.

### 4.7 Checkbox and checkmark accents [C][R]

- **Static scan:** of the 60 native `checkbox`/`radio`/`range` inputs in `src`, every one carries `accent-gmi-interactive` (often a few lines below the `type`) or sits under a scoped accent rule (`photoTheme.css:42`, `gmiEdit.css:104`, `photoWorkspace.css:337`, `photoHyperlinkReview.css:40`, `globals.css:443`).
- **Browser evidence:** the 28 November audit measured every visible control computing to `rgb(0, 117, 149)` [R].
- **Gaps:**
  - The overwrite approval «Erstatt tidligere rettinger» and «Avansert» checkboxes (`GmiBatchInspector.js:387-389`) rely only on the module scope and have no `gmi-focus-ring`. Native keyboard focus is the browser default outline, which is not teal.
  - No zero-specificity global guard exists, so a control rendered outside its module (a portal or new dialog) would be browser blue.
- **Recommendation:**
  - Add a global zero-specificity guard. Changing a global base style needs explicit authorization (D10):

    ```css
    :where(input[type=checkbox], input[type=radio], input[type=range]) { accent-color: var(--gmi-interactive); }
    :where(input[type=checkbox], input[type=radio]):focus-visible { outline: 2px solid var(--gmi-interactive); outline-offset: 2px; }
    ```
  - Give the two Rettinger checkboxes explicit `accent-gmi-interactive gmi-focus-ring`.
  - Add a browser contract that walks every workspace and wizard step, including the risk and overwrite states, and asserts computed `accent-color` and focus outline colour for each visible native control.

### 4.8 Wording: FOTO format names and Norwegian plurals [C][R]

**Format names.** The picker (`photoExportRules.mjs:9-11`) shows «Gemini-kompatibel Skråfoto 2019», «Skråfoto 2019 (standard)» and «Norsk Vann AsBuilt 5.2». Two places still say «Legacy og AsBuilt»:

- `PhotoCaptureMetadataDialog.js:131`: «Kan blokkere eksport for Legacy og AsBuilt.» → «Kan blokkere eksport som Skråfoto 2019 (standard) og Norsk Vann AsBuilt 5.2.»
- `photoCaptureTimeInput.mjs:32`: «Legacy og AsBuilt krever sekunder.» → «Skråfoto 2019 (standard) og Norsk Vann AsBuilt 5.2 krever sekunder.»

`exportContract.mjs:5-7` labels («Legacy Skråfoto 2019») are internal; no UI consumer was found. Leave them. The `gemini-legacy2019` and `legacy2019` keys are profile identifiers and stay.

**Plurals (singular for a count of 1).**

| Location | Current | Fix |
| --- | --- | --- |
| `GmiEditWorkspace.js:363` | «Alle {n} rettinger for laget fjernes» → «Alle 1 rettinger» | n = 1: «Rettingen for laget fjernes» |
| `DeliveryWizard.js:350` | «{n} plasseringer er valgt for overføring til GML …» (probable source of «1 plasseringer») | count helper for all three counts |
| `DeliveryWizard.js:91` | «{n} bilder er ikke valgt …» | count helper |
| `page.js:626` | «{n} bilder er lagt til.» | count helper |
| `PhotoPositioningWizard.js:349, 362` | «{n} bilder», «{n} bilder: Posisjon tilgjengelig» | existing local `plural` |
| `PhotoLayerCard.js:57` | «{n} bilder» | count helper |
| `PhotoImportWizard.js:84, 88`; `PhotoImportReviewStep.js:36-37` | «{n} bilder …» | count helper |
| `GmiBatchInspector.js:306-307` | «{n} objekter …» | count helper |
| `PhotoGmlSummary.js:26` | «{n} bilder uten entydig GML-treff» | count helper |
| `PhotoHyperlinkReviewDialog.js:145, 300` | «bildereferanse(r)», «referanse(r)» | proper singular/plural |
| `photoHyperlinkReview.mjs:229` | «lagret flytting(er)» | proper singular/plural |
| `photoExportReadiness.mjs`, `photoExportPlan.mjs:136-137` messages | «{n} bilder har …» | already passed through `singularCopy` where rendered via `photoCompletion.mjs:232`/`PhotoExportStatus.js:25`; verify every render path, otherwise use the helper |

«n av m bilder» agrees with *m* («1 av 1 bilde», «1 av 5 bilder»).

**Recommendation (D11):** promote the identical local `plural(count, one, many)` into one shared module, for example `src/lib/norwegianCount.mjs`, and replace the three identical copies. Keep `singularCopy` for message strings that already depend on it. This consolidates a duplicate helper rather than adding a parallel mechanism.

### 4.9 Residual consistency items folded into the module slices [C]

- `▸/▾` in `photoPositioningWizard.css:29-30` → `CaretRightIcon`/`CaretDownIcon`, as in the delivery tree.
- Warning and success literals in `photoPositioningWizard.css` and `photoCompletion.css` (`#875400`, `#6b4300`, `#5c3a00`, `#245d41`, `#fff7e6`, `#d9a441`, `#ecd3a0`) → `--gmi-validation-*` via `data-validation-tone`.
- `.gmi-edit-dialog` (`gmiEdit.css:155`): hex border and text, 8 px radius → tokens and the 16 px dialog radius.
- `photoExportWizard.css:10-11` tone colours `#245d41`/`#875400` → tokens.
- Native `title` on the disabled «Last ned revidert GMI» and the WMS opacity range.
- Documentation and information modals (AppInfo, StandardsInfo, Stats, DataDisplay, ZValidation, Incline): **styling only** (tokens, radius, close control, type tier). Their content review is the separate subsequent task.

## 5. Visual versus interaction classification

| Item | Class | Accepted functionality at risk |
| --- | --- | --- |
| S01 tokens and tiers | Visual | Layout geometry at laptop sizes (mitigated: Standard = today) |
| S03 completion frame | Visual (one data attribute) | Receipt focus and transaction contract (same dialog, no remount) |
| S05 Angre/Gjør om | Visual + control type | Undo/redo history, aria-disabled semantics, keyboard shortcuts (unchanged handlers) |
| S06 wizard frames | Visual | Footer reachability, Pakke tree scrolling |
| Checkbox guard | Visual (global base style) | None if zero specificity |
| Wording | Copy | Text-pinned tests only |
| **S02** | **Interaction** | Draft ticket, staged-source navigation, capture-time choices, finding 08 |
| **S04** | **Interaction + model** | Finding 01 direct save, coupled FOTO/Rettinger save, explicit-choice protection, proposal refresh |

## 6. Decisions needed (gate before the affected slices)

| ID | Question | Recommendation | Blocks |
| --- | --- | --- | --- |
| D1 | Size strategy for S01 | Two tiers via size tokens; root font size unchanged | U1 |
| D2 | Large-tier breakpoint | `(min-width: 1600px) and (min-height: 860px)` CSS px | U1 |
| D3 | Token values | Table in §4.1 | U1 |
| D4 | Data Table on Large tier | 11 px text, 28 px rows (CSS only); 12 px / 32 px rows deferred post-release | U3a |
| D5 | Wizard frames | Two fixed-height frames (§4.6); Pakke override removed | U4 |
| D6 | Completion dialogs | Same dialog, compact frame for positioning and hyperlink review; delivery done stays in Pakke | U5 |
| D7 | Angre/Gjør om | Labelled secondary buttons, `ArrowUUp*` pair app-wide, existing accessible names kept | U6 |
| D8 | S02 | Auto-advance to Plassering after successful GML staging | U8 |
| D9 / D9b | S04 | Show saved FOTO choices; equal and explicit = unchanged (not saved); equal and automatic = «Bekreft automatisk valg» (saved, as today) | U9 |
| D10 | Global native-control guard | Approve the `:where` accent and focus rule in `globals.css` | U1 |
| D11 | Count helper | One shared `plural` module; replace duplicates | U7 |
| D12 | Large-tier space | Sidebar default 440 px; Rettinger inspector `clamp(400px, 30vw, 680px)` | U3b |

## 7. Proposed `AGENTS.md` additions (draft; not applied)

Apply to "UI design and styling standards" in U0, with the values decided in §6. Existing rules stay as they are unless marked *revise*. Keep it general; feature decisions stay in reports.

**Branding and typography (revise the density bullet; add):**

- «Type sizes come from the size tokens in `globals.css`: `--gmi-font-table`, `-caption`, `-compact`, `-body`, `-heading-sm`, `-heading`, `-title`. Do not add px or Tailwind arbitrary font sizes (`text-[11px]`) in new or touched chrome. Do not use half-pixel sizes. No UI text is smaller than `--gmi-font-caption`, except Data Table cells (`--gmi-font-table`).»
- «Two size tiers: Standard, and Large at `(min-width: 1600px) and (min-height: 860px)`. Only the tokens change between tiers; components never add their own breakpoint for size. Do not change the root font size.»
- «The three densities map to tokens: reading (AppInfo/Om) uses the body and heading tokens at reading line length; compact workspace uses `--gmi-font-compact`; the dense table uses `--gmi-font-table`.»

**Buttons (add):**

- «Control heights come from `--gmi-control-dense`, `-compact`, `-control`, `-footer` and `--gmi-map-control`. Every button in one row or footer shares one height token. Icon sizes come from `--gmi-icon-dense`, `--gmi-icon` and `--gmi-icon-close`, applied by the recipe, not per call site.»
- «History controls are labelled: visible «Angre» and «Gjør om» secondary buttons with `ArrowUUpLeftIcon`/`ArrowUUpRightIcon`. Their accessible names and tooltips name the operation. Never icon-only.»
- «Disabled controls that need an explanation use `aria-disabled` with the shared tooltip, never a native `title`.»

**Form controls (revise the accent bullet):**

- «A zero-specificity global guard sets the teal accent and teal focus outline on every native checkbox, radio and range. Still add `accent-gmi-interactive` and `.gmi-focus-ring` to new or touched controls, including confirmation, overwrite and risk-approval checkboxes. A browser contract asserts computed accent and focus colours.»

**Dialogs and wizards (new subsection):**

- «Wizards use the shared frame (`.photo-collection-dialog` family) at one of two sizes, `--gmi-wizard-standard` or `--gmi-wizard-wide`. The height is fixed across all active steps; only the step body scrolls. No step may change the frame size. Footer actions use `--gmi-control-footer`, with Avbryt and Tilbake at the left of the forward/final action group.»
- «Completion states (after the final confirmation saved) use the compact completion frame on the same dialog: content-sized up to a maximum, centred, body scrolling, one primary «Lukk» and at most one contextual action. State the outcome once.»
- «Single-step dialogs are content-sized: confirmations 460 px, forms up to 620 px; 16 px radius, tokens only, `GmiConfirmDialog` for confirmations.»
- «A wizard does not stop on a notice-only screen: after a successful staging action that leaves nothing to decide on the current step, advance to the next step and announce the result.»

**Review workflows (new, general):**

- «When a review reopens over saved decisions, show what is already saved, with a text and icon cue, separately from new changes. A choice equal to the saved state is not a change: it is not counted, saved or listed as one.»

**Wording (new):**

- «Counts use singular for 1 through the shared count helper; never «(r)», «(er)» or a hard-coded plural after a variable. «n av m» agrees with m. Format names in UI text match the export picker labels (for example «Skråfoto 2019 (standard)», «Norsk Vann AsBuilt 5.2»); internal profile keys never appear in UI text.»

**Verification (revise the laptop-size bullet):**

- «Check layouts at 1280×720 and 1366×768 (Standard tier) and at 1920×1080 and 2560×1440 CSS px (Large tier). Measure bounding boxes for overlap, footer reachability and wizard height constancy.»

## 8. Implementation plan

Each slice is one commit and one completion report. "Focused", "Expanded" and "Full" follow the `AGENTS.md` risk levels. Browser runs use a fresh isolated production build on a task-owned port, serially, with `PHOTO_UI_URL`; stop only that server.

### Order and dependencies

```
Decision gate D1–D12
  U0 AGENTS.md standards ───────────────────────────────┐
  U1 Foundation tokens + native guard ─┬─ U2 Shared recipes ─┬─ U3a–U3d module migration ─ U10 closure
                                       ├─ U4 Wizard frames ─ U5 Completion dialogs
                                       └─ U6 Angre/Gjør om
  U7 Wording (independent)
  U8 S02 (after U5, same file)   U9 S04 (after U5, same dialog)
```

Recommended sequence: U0 → U1 → U6 → U7 → U4 → U5 → U8 → U9 → U2 → U3a → U3b → U3c → U3d → U10. U7 can run in parallel at any time. U8 and U9 may run in parallel with U2/U3 when they touch different files.

### U0: Permanent design standards in `AGENTS.md`

- **Changes:** apply §7 with the decided values. Documentation only.
- **Reuse:** existing section structure.
- **Risk:** none functional.
- **Verification:** content and link check, `git diff --check`.
- **Acceptance:** every §6 decision is reflected; no feature-specific detail added.
- **Model:** Sonnet 5.5, medium effort. Editorial precision against an approved draft.

### U1: Foundation tokens, tiers and native-control guard

- **Changes:** in `globals.css`:
  - the type, control, icon, wizard-frame and completion-frame tokens with Standard values equal to today's;
  - the Large-tier media block;
  - the `:where` accent and focus guard (D10).

  No consumer changes, except explicit classes on the two Rettinger checkboxes. Add a Node contract test: tokens exist, Standard values match the current computed sizes of the reference recipes, the guard exists with zero specificity.
- **Reuse:** existing `:root` and `@theme inline` blocks. Tailwind utilities for the tokens if useful (`text-gmi-compact`).
- **Risk:** low. The global base rule is zero specificity.
- **Verification:**
  - Focused: Node contract test and eslint.
  - One production browser run of `shellAccessibilityUi` and `gmiBatchRiskGateUi` with a new computed accent and focus assertion for the overwrite checkbox.
- **Acceptance:** no computed style change at 1366×768 on the main view, Validator, Rettinger or FOTO (screenshot diff by eye). The guard and tokens are present.
- **Model:** Opus 5.5, high effort. Global cascade design sets the foundation for every later slice.

### U2: Shared recipes on tokens

- **Changes:**
  - `.gmi-compact-button`, `.gmi-primary-control`, `.gmi-compact-field`, `.photo-icon-button`, `.gmi-workspace-close`, `.gmi-map-toolbar-icon-button`, `.gmi-map-services-trigger`, `.layer-card-icon-button`, `.gmi-bar-button`, `.photo-icon-tooltip` → height, font and icon tokens.
  - One shared wizard-footer button rule replaces the three duplicates.
  - The `.photo-icon-button` base moves from `photoWorkspace.css` to `globals.css`, since it is used app-wide.
- **Reuse:** recipes in place; no new variants.
- **Risk:** medium. Every module changes at once on the Large tier. Standard must stay identical.
- **Verification:**
  - Expanded: `shellAccessibilityUi`, `buttonConsistencyUi`, `mapTeardownUi`, `layerHighlightPanel`, `mapPaneToolbar`, `photoMapInteractionSlice2Ui`, `deliveryWizardUi`, `gmiEditWorkspaceUi`, `layerDataTableGeometryUi`.
  - Computed size checks at 1366×768 (unchanged) and 1920×1080 (Large values).
- **Acceptance:** Standard sizes unchanged. On Large, every recipe control grows per D3 with no overlap in the map control stacks or toolbars at 1920×1080 and 2560×1440.
- **Model:** Sonnet 5.5, high effort.

### U3: Module typography migration (S01 main body; four sub-slices)

| Sub-slice | Scope | Key tests (expanded) | Model |
| --- | --- | --- | --- |
| U3a Rettinger and Data Table | `gmiEdit.css` (57 small sizes, 34 hex), `GmiEditWorkspace`, `GmiBatchInspector`, `GmiObjectEditor`, `GmiChangeList`, `LayerDataTable` (text tokens only; `ROW_HEIGHT`, sticky offsets and column sizing untouched, D4) | `layerDataTableGeometryUi`, `gmiTableReviewUi`, `gmiCheckboxSoftFocusUi`, `gmiBatchInspectorUi`, `gmiBatchInspectionHighlightUi`, `gmiRettingerSidebarUi`, `validatorDataTableSlice3Ui`, `gmiR4UxPolishUi` | Sonnet 5.5, high (protected geometry, status-only test files) |
| U3b Shell, Validator, layer cards, Karttjenester | `page.js` sidebar default (D12), `LayerPanel`, `LayerManager`, `LayerFilterSections`, `LayerHighlightPanel`, `MapServicesControl`, `ValidationV2*`, `FieldValidationSidebar`, Gemini cards | `shellAccessibilityUi`, `validationV2RuleCountsBrowser`, `geminiPopupBrowser`, `geminiWorkflowBrowser`, `layerAnalysisUi`, `gmiValidatorSelectionUi` | Sonnet 5.5, medium |
| U3c FOTO workspace | `photoWorkspace.css` (67 hex), `photoEdit.css`, `photoImageViewer.css`, `photoCollectionPanel.css`, inspector, popups, command bar | `photoWorkspaceUi`, `photoWorkspacePass1dUi`, `photoWorkspaceStacksUi`, `photoMapInteractionSlice2Ui`, `photoDeliveryExclusionUi`, `photoAcceptanceRenderingUi`, `photoDeliveryPlanning` (colour parity) | Sonnet 5.5, medium |
| U3d Wizards and dialogs | Wizard step bodies (`deliveryWizard.css`, `photoExportWizard.css`, `photoPositioningWizard.css` incl. `▸/▾` and literals, `photoCompletion.css`, `photoHyperlinkReview.css`), metadata, confirm, and information modals (styling only) | `deliveryWizardUi`, `photoImportWizardUi`, `photoPositioningUi`, `photoHyperlinkReviewUi`, `appInfoUiContract`, `statsUiContract` | Sonnet 5.5, medium |

- **Per sub-slice changes:**
  - replace px and arbitrary sizes with tokens;
  - apply the floor (8/9/10.5/11.5/12.5 px → nearest token);
  - convert status literals to `--gmi-validation-*`;
  - remove native `title` on controls.
- **Reuse:** tokens, `data-validation-tone`, `PhotoIconButton`, carets.
- **Risk:** medium (text reflow, truncation, contracts asserting px sizes).
- **Verification:**
  - Expanded per row above.
  - Screenshots at all four verification sizes.
  - Computed font size of representative nodes in both tiers.
  - Contrast re-check of `--gmi-font-caption` text on cyan-soft and active-row fills.
- **Acceptance:**
  - No literal font size, status hex or native control `title` remains in the module.
  - Standard-tier screenshots match today's, except the documented floor raises.
  - On the Large tier, text reaches the D3 sizes with no overlap, no single-action wrap and reachable footers.
  - Accepted behaviour suites pass.

### U4: Wizard frames (S06)

- **Changes:**
  - Apply `--gmi-wizard-standard` and `--gmi-wizard-wide` to the five frames.
  - Fixed height; remove the Pakke override; the package tree scrolls in the body.
  - Restyle single-step dialogs to the 16 px radius and tokens.
- **Files:** `globals.css` (frame), `photoExportWizard.css`, `deliveryWizard.css`, `photoHyperlinkReview.css`, `photoCompletion.css`, `gmiEdit.css` (`.gmi-edit-dialog`), `photoWorkspace.css` (metadata).
- **Risk:** low–medium (footer reachability at 1280×720, Pakke tree).
- **Verification:** expanded: `deliveryWizardUi` (four modes), `photoExportWizardUi`, `photoExportLayoutUi`, `photoImportWizardUi`, `photoPositioningUi`, `photoHyperlinkReviewUi`, `photoCompletionUi`, `wizardTransactionContract`. New measurement: identical dialog box on every step.
- **Acceptance:**
  - At all four sizes each wizard's bounding box is identical on every active step, including Pakke.
  - Footers are visible without page scroll.
  - Bodies scroll.
  - Delivery ZIP entries and bytes are unchanged (existing assertions).
- **Model:** Sonnet 5.5, medium.

### U5: Compact completion dialogs (S03)

- **Changes:**
  - A `.gmi-wizard-complete` (or `[data-wizard-state=complete]`) frame rule in `globals.css`.
  - Positioning uses the existing `data-saved`.
  - The hyperlink review gets `data-receipt` and a footer with «Lukk» and the existing «Kontroller i Validator».
  - Receipt lists scroll inside the body.
- **Reuse:** the same `<dialog>`, existing receipt markup, existing focus-to-heading.
- **Risk:** low.
- **Verification:**
  - Focused–expanded: `photoPositioningUi`, `photoGmlCaptureApprovalUi`, `photoHyperlinkReviewWritableUi`, `wizardTransactionContract`.
  - New checks: centred within 1 px; height ≤ max; a long synthetic receipt scrolls; focus on the receipt heading; Escape and «Lukk» return focus to the opener.
- **Acceptance:** a short receipt is at most 560 px wide (640 Large) with height fitted to the content. A long one scrolls inside a frame of at most 640 px. Transaction semantics are unchanged.
- **Model:** Sonnet 5.5, medium.

### U6: Labelled Angre/Gjør om (S05)

- **Changes:**
  - Labelled history buttons in the Rettinger footer and the FOTO command bar.
  - One icon pair.
  - The download button's `title` replaced.
  - A small shared component or a `PhotoIconButton` visible-label variant, reusing `usePhotoIconTooltip`.
- **Files:** `GmiEditWorkspace.js`, `PhotoEditCommandBar.js`, `gmiEdit.css`, `photoEdit.css`, possibly `PhotoIconButton.js`.
- **Risk:** low–medium (focus and keyboard on history; status-only tests).
- **Verification:**
  - Expanded: `gmiEditDraftGuardUi`, `gmiEditSelectionUi`, `gmiBatchInspectorUi`, `photoHyperlinkReviewWritableUi` (contextual undo), the FOTO edit suites (`photoWorkspaceEditUi`, `photoDirectionLayerUi`, `photoWorkspaceStacksUi`), `buttonConsistencyUi`. Node `photoEditSession` unchanged.
  - Node `gmiEditSessions` unchanged.
  - Screenshots of the footer at 1280×720 (380 px sidebar) and 2560×1440.
- **Acceptance:**
  - Visible text «Angre»/«Gjør om» at `--gmi-control-compact`.
  - The unavailable state is focusable with an explanation.
  - Tooltips name the operation.
  - Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y still work in FOTO.
  - Undo and redo of stage, discard and discard-all behave exactly as accepted in finding 04.
  - No row wraps at 1280×720.
- **Model:** Sonnet 5.5, high (accepted finding 04 behaviour adjacent).

### U7: Wording (format names and plurals)

- **Changes:**
  - Shared count helper (D11).
  - Every string in §4.8.
  - The two format-name strings.
- **Risk:** low (text-pinned tests).
- **Verification:**
  - Focused: Node tests for the helper and for `photoCaptureTimeInput`, `deliveryWizard`.
  - Text-contract updates listed one by one.
  - eslint.
  - One browser smoke run of `deliveryWizardUi` and `gmiEditDraftGuardUi` (Forkast alle dialog with one correction).
- **Acceptance:**
  - A source grep finds no `(r)`/`(er)` suffix and no hard-coded plural after a bare count in UI text.
  - The «Forkast alle» dialog with one correction reads «Rettingen for laget fjernes».
  - Export GML text with one placement reads «1 plassering».
- **Model:** Sonnet 5.5, low–medium.

### U8: S02, auto-advance after GML staging

- **Changes:** in `includeSource`, call `positions()` after successful staging for both kinds. Announce via the footer status. Update test helpers.
- **Risk:** medium (draft navigation).
- **Verification:**
  - Expanded: `photoPositioningUi`, `photoGmlCaptureApprovalUi`, `photoDeliveryDefaultsUi` and `finding08GateUi` (finding 08), `wizardTransactionContract`.
  - Node `photoSourceWorkflow` and `photoSourceWorkflowDraft`.
  - Fresh build.
- **Acceptance:**
  - GML staging lands on Plassering with the source's candidates.
  - A staging error stays on Koblinger with the message.
  - Back returns to Koblinger and Kilder with per-source Angre.
  - Capture-time choices are saved with «Lagre endringer».
  - Cancel discards everything.
  - Automatic EXIF yields to GML while explicit choices stay protected.
- **Model:** Opus 5.5, high (transaction-bound navigation).

### U9: S04, saved decisions in the hyperlink review

- **Changes:**
  - Read-only saved delivery state on groups.
  - The `unchanged` classification and progress counting.
  - The save plan filters out unchanged decisions.
  - «Lagret» tags.
  - The Kontroll «Allerede lagret» section and receipt.
  - The reproduction step first (§4.4).
- **Files:** `photoHyperlinkReview.mjs`, `photoHyperlinkReviewSave.mjs` (planner input only), `PhotoHyperlinkReviewDialog.js`, `photoHyperlinkReview.css`.
- **Risk:** medium–high (coupled save, finding 01).
- **Verification:**
  - Expanded: Node `photoHyperlinkReview`, `photoHyperlinkReviewSave`, `photoHyperlinkTransferTransaction`, `photoHyperlinkTransferExport`, `effectiveGmiProposal`, `photoDeliveryIntent`, `photoDeliveryPlanning`, `wizardTransactionContract`.
  - Browser: `photoHyperlinkReviewUi`, `photoHyperlinkReviewWritableUi`, `photoDeliveryIntentUi`.
  - Fresh build.
- **Acceptance:**
  - Reopening after saving GML shows the group as «Lagret i FOTO: Lever som GML».
  - Re-selecting GML on an explicit choice is shown as unchanged, is not saved and is absent from the receipt.
  - Only unchanged selections block with «no-changes».
  - An automatic equal choice is labelled «Bekreft automatisk valg» and still saves as explicit.
  - Mixed saves, rollback, Original byte identity and the proposal fingerprint remain as accepted.
- **Model:** Opus 5.5, high (model and two-owner commit semantics).

### U10: Closure

- **Changes:**
  - Final `AGENTS.md` values, if U1–U3 tuning changed any.
  - A source guard test: no arbitrary px font sizes in touched modules, no `▸▾⚠✕` glyphs, no native `title` on `PhotoIconButton` or close controls, no status hex in module CSS. The test lists each exemption.
  - Consolidated screenshots at four sizes for review.
- **Verification:** Focused (Node guard, `git diff --check`). **Full automated regression is the separate release step 5**, not part of this slice.
- **Model:** Sonnet 5.5, medium.

## 9. Testing strategy

- **Levels:**
  - U0, U1, U5 and U7: focused.
  - U2, U3, U4, U6, U8 and U9: expanded, with the suites listed per slice.
  - Full serial Node and full production-browser regression: once, at release verification (sequence step 5) on a fresh build.
- **Measurement over screenshots:**
  - computed font size and control height per tier;
  - bounding boxes for overlap, wizard height constancy and completion centring;
  - computed accent and focus colour for every native control;
  - contrast of caption-size text on cyan-soft and the active-row fill.

  Screenshots at 1280×720, 1366×768, 1920×1080 and 2560×1440 for human review.
- **Contracts:**
  - Text, class and computed-size assertions change only with an explained reason per assertion.
  - Never relax ZIP, byte, hash, proposal or safety assertions.
  - The table geometry contract (28 px rows, 32 px selection column, sticky offsets) stays untouched (D4).
- **Manual acceptance:** a short targeted Preview pass after U3d and after U9, at one laptop size and on a 27-inch monitor. It covers readability, wizard sizes, completion dialogs, history buttons, S02 navigation and S04 reopen. It does **not** repeat the completed acceptance programme.

## 10. Risks, assumptions and out of scope

**Risks:**
- The Large tier changes how every module looks on big monitors. Get approval for the D3 values with a pair of 2560×1440 screenshots after U2, before U3.
- Truncation and reflow at larger text. Long filenames and Norwegian compounds need the existing `overflow-wrap: anywhere` and `min-width: 0` patterns.
- S04 changes what counts as a change in a writable, two-owner save. Keep the planner input-only change and the reproduction step first.

**Assumptions (unverified):**
- Viewport size is an adequate proxy for monitor size.
- The operator's 27-inch setup runs at 100–125 % OS scaling.
- Browser zoom as an interim workaround is expected to work but was not tested here.

**Out of scope:**
- The content review of documentation and information modals (separate subsequent task; their styling is in U3d).
- Status label case (D8 of 28 November).
- Kontakt placement, the keyboard-help disclosure, the `--color-*` block, and a user-selectable display size (post-release).
- 3D, Profilanalyse and statistics redesign beyond tokens.
- Validator rule wording.

## 11. Commands and checks

| Command | Result |
| --- | --- |
| `git rev-parse --show-toplevel`, `git branch --show-current`, `git rev-parse --short HEAD`, `git status --short` | `feature/photo-workspace`, `19c0dfb`; tracked tree clean; six untracked report entries (start and end) |
| `git log --oneline b092090..HEAD` | 33 commits reconciled against completion reports |
| Reads | `AGENTS.md`; the three primary reports; S1, S1 alignment, S2 follow-up, Batch A, Batch B, finding 01, 02/03/05 and 04 completion reports; the 04/08/09 plan headings; `globals.css`; delivery, export, positioning, hyperlink review, completion and FOTO theme CSS |
| Source greps (`grep`, `sed`, `wc`) | Font sizes, control heights, hex literals, native `title`, glyphs, plurals, format names, native controls and accents, wizard frames, undo/redo controls, S02 and S04 code paths |
| Not run | Application tests, eslint, build and browser: planning only, and no code changed. Browser evidence is carried from the 28 November audit and the completion reports where marked [R] |
| `git diff --check` | Clean (no tracked changes) |

**Git:** nothing staged, committed, pushed, reset, restored or stashed. Added only this report. Existing untracked files preserved.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
