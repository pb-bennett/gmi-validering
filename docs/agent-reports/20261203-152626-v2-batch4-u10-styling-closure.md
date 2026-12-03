# GMI Validator 2.0 – Batch 4 (U10) completion: final styling consistency review

2026-12-03, Europe/Oslo. Agent: Claude Opus 5.5. Implements Batch 4 (U10) of the
[consolidated plan](20261202-103727-v2-final-styling-ux-consolidated-plan.md) (§8 U10), taking into account the
[consolidated repair](20261203-091409-v2-styling-consolidated-repair.md), the
[V01/V15/V26 refinements](20261203-110217-v2-visual-refinements-v01-v15-v26.md) and
[Batch 3](20261203-120614-v2-batch3-u8-u9-completion.md). The 27 accepted visual findings and the accepted Batch 3
behaviour were not reopened. No new functionality, information-modal content, statistics, 3D, dependency, version or
release change.

| Check | Result |
| --- | --- |
| Repository / branch | `C:/GitHub/gmi-validering-test`, `feature/photo-workspace` |
| HEAD at start and end | `669e318` (expected start commit); clean tracked tree at start |
| Outcome | Review complete. Small tooltip and control-recipe corrections, one documentation precision fix and a new source guard, approved by the operator. Follow-up (§5): `photoWorkspaceStacksUi` now separates the supported layout contract from a below-minimum 1024×620 resilience check and runs every subtest (15 pass, 0 fail, 1 todo); the «Flytt med klikk» failure was a test-harness assumption and is fixed. The below-minimum pan defect O4b was then approved and corrected (§5.5): the suite now gives 15 pass, 0 fail, 0 todo. The O4b correction is approved and the residual narrow-map card overlap (701–1150 px) is accepted as a known below-minimum limitation (§5.6). **U10 is closed.** Nothing committed or pushed |

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## 1. Review findings and disposition

Observed by source scan at `669e318` (scripts in the session scratchpad, outside the repository) and confirmed in the
production build where marked **[B]**.

| # | Area | Finding | Disposition |
| --- | --- | --- | --- |
| F1 | Size tokens and fallbacks | Every size-token use carries its Standard fallback; the Large block holds only `:root` overrides; no Tailwind shorthand without fallback | **Compliant.** Existing contract passes; no change |
| F2 | Approved compact exceptions | The named exemptions (Data Table, Profilanalyse cards, legends, 3D popup, Høydekontroll, Datautforsker, filters, FOTO pills/legend card) match `AGENTS.md` and the source guard; no arbitrary or px font size outside them | **Compliant.** No change |
| F3 | Status colours in module CSS | No red/amber/yellow/green literal remains in module CSS (hue scan of every hex). Status browns/greens from the plan (§4.9) are gone | **Compliant.** Now enforced by a guard (§2.3) |
| F4 | Glyphs and icon library | No `▸▾▼▲✕⚠` glyphs; one icon library; every Phosphor icon uses `weight="regular"`. `×` remains only as the multiplication sign in dimensions | **Compliant.** Now enforced by a guard |
| F5 | Native `title` on icon-only controls | Icon-only buttons still used a native `title` instead of the shared tooltip: Gemini WFS header (zoom, disclosure; the recorded audit item), Gemini line/point visibility toggles, Gemini WMS disclosure (recorded audit item), Validator filter/sort/reset, Lagmarkering up/down/reset, the workspace «Om appen» trigger, Rettinger «Lukk detaljer», «Lukk datatabell», the Data Table zoom cell and the 3D popup close | **Fixed** except the Data Table zoom cell and the 3D popup (exempt, §3) |
| F6 | Disabled/unavailable explanations in native `title` | FOTO edit flow «Neste» («Ingen flere i listen»), the inspector delivery choice (GMI/GML/Ikke reasons) and the FOTO list destination pill explained themselves only through a native `title`, against `AGENTS.md` | **Fixed** (shared tooltip, `aria-disabled` unchanged) |
| F7 | Unstyled control **[B]** | The import-wizard preview «Vis stort» rendered as a bare 20×20 glyph with no surface, border or hover, pushed against the image's right edge. Its rule `.photo-preview-open.photo-icon-button` existed but never matched, because the button was not a `PhotoIconButton` | **Fixed.** Uses `PhotoIconButton`, the same recipe as the FOTO inspector: 32/36 px overlay, 8 px from the image corner |
| F8 | Close control name | Map measuring tool «Lukk» had the accessible name «Lukk» with the specific name only in `title` | **Fixed.** `aria-label="Lukk måleverktøy"` (contains the visible text) |
| F9 | Documented sizes | `AGENTS.md` gave the workspace close (32×32), map toolbar (36×36) and Karttjenester (30×30) footprints without the tier; they are 36, 40 and 34 px on the Large tier | **Fixed** in `AGENTS.md` (tokens named, both tiers stated) |
| F10 | Near-palette neutrals in module CSS | 96 hex literals remain in module CSS, none a status hue: mainly `#e6f6f9` (12×, a lighter cyan than `--gmi-cyan-soft`), `#dce3ea` (8×, between border tokens), image-viewer dark greys and the `#568dc0`/`#1e4f80` badge | **Recorded, not changed.** Mapping them to tokens is a visible colour change on accepted surfaces (operator decision O1) |
| F11 | Raw Tailwind status colours in JSX | `LayerPanel` remove warning and `TestModeControl` (amber), `PhotoEditBoundaryDialog` «Forkast», `PhotoGmlSummary`, `PhotoWorkspaceInspector`, `ContactForm` (red/rose), the AppInfo «Ny» badge (blue), plus the excluded Profilanalyse, Statistikk and diagnostics panels | **Recorded, not changed.** Close to the palette but not identical; converting changes accepted colours (O1) |
| F12 | Hand-drawn SVG | `FileUpload` drop illustration; spinners in Profilanalyse; Statistikk metric icons; 3D popup | **Recorded.** Visible changes on accepted or excluded surfaces (O2) |
| F13 | Legacy `--color-*` block | `globals.css` still defines the 11 «Modern Blue» `--color-*` variables; no consumer remains in `src` | **Recorded** (dead code; removing a global block needs authorisation, post-release per plan) |
| F14 | Responsive layout | Touched controls keep their footprint; measured at all seven viewports (§4) | **Compliant** |

## 2. Changes and justification

### 2.1 Shared tooltip for controls outside the icon-button recipe

`PhotoIconButton.js` gains `TooltipButton`: a plain `<button type="button">` that keeps the caller's classes and
footprint and attaches the existing shared tooltip (`usePhotoIconTooltip`, the same helper `GmiHistoryButton`,
`MapPaneToolbar` and the Rettinger download already use). Reason: `.photo-icon-button` is unlayered and fixes a 32 px
round footprint, so the many compact controls with their own accepted geometry (24 px detail close, 19×26 px table
close, Validator 32 px bordered toolbar, Lagmarkering `p-1` actions) could not move to `PhotoIconButton` without
changing geometry. Each `TooltipButton` instance attaches on its own mount, so conditionally rendered controls work. No
new visual variant or colour.

Converted (accessible names, `aria-*` state, `disabled`/`aria-disabled`, handlers and classes unchanged; the Data Table
close, which had no `type`, now has `type="button"`, and no converted control sits inside a `<form>`):

- `GeminiReferenceCard.js`: zoom and disclosure header actions, line/point visibility toggles (tooltip keeps the
  former «Skjul/Vis … fra Gemini WFS» text).
- `LayerManager.js`: Gemini WMS disclosure.
- `ValidationV2Workspace.js`: «Åpne/Lukk filtre», «Sorter: …», «Nullstill filter og sortering».
- `LayerHighlightPanel.js`: «Flytt laget opp/ned», «Nullstill lagmarkering» (tooltip keeps the former short text).
- `ProductHeader.js`: workspace «Om appen, versjon …» trigger (`buttonRef` keeps the AppInfo focus-return ref).
- `GmiChangeSetDetail.js`: «Lukk detaljer»; `LayerDataTable.js`: «Lukk datatabell» (table geometry untouched).
- `PhotoEditCommandBar.js`: «Neste» explains «Ingen flere i listen» in the shared tooltip when unavailable.
- `PhotoDeliveryToggle.js`, `PhotoDeliveryCycleButton.js`: destination explanations and unavailable reasons.

### 2.2 Other corrections

- `PhotoImportPreview.js`: «Vis stort» → `PhotoIconButton` (F7). Visible change in the import wizard: a bordered
  overlay control in the image corner instead of a bare glyph beside the image; same name, same action.
- `MapInner.js`: measuring tool close gets `aria-label="Lukk måleverktøy"`; the duplicate `title` is removed (F8).
- `AGENTS.md`: tiered sizes for the close, map toolbar and Karttjenester controls; `TooltipButton` and the guard named
  in the icon-only rule (F9).

### 2.3 Source guard (`tests/designTokensContract.test.mjs`)

Three new contracts, each exemption named in the test:

1. Phosphor only: no text glyphs, no other icon library, `weight="regular"` only.
2. No native `title` on icon-only buttons, close controls (`aria-label` starting «Lukk») or `disabled`/`aria-disabled`
   buttons, and none on `PhotoIconButton`/`TooltipButton`/`GmiHistoryButton`. Exempt: 3D popup close, Data Table zoom
   cell, view-mode and sort-header buttons, filename copy, Profilanalyse terrain refetch (§3).
3. No status hue (saturated red/orange/yellow/green) literal in module CSS; `globals.css` defines the palette and is
   exempt.

The guard was run against the exported `669e318` source tree: rule 2 fails there (first hit: the Gemini zoom button),
so it detects the state this batch corrected.

### 2.4 Explained test contract updates

- `tests/appInfoUiContract.test.mjs`: pinned `title=` on the header trigger → asserts `TooltipButton` and no `title`;
  `ref=` → `buttonRef=` (same ref).
- `tests/photoExportFlowUi.test.mjs`: «Neste» `.title` → `dataset.iconTooltip`, plus `title` is null.
- `tests/photoDeliveryIntentUi.test.mjs`: the «Ikke» option's `.title` → `dataset.iconTooltip`, plus `title` is null
  (found by run 1, §4).

No assertion was removed or relaxed.

## 3. Exemptions kept (reasons)

- **Data Table zoom cell** (`title="Zoom til"`): protected table; the shared tooltip consumes the first Escape while
  shown, which would change keyboard behaviour inside the table.
- **Data Table view modes and sortable headers**: native `disabled` with a `title` explanation is pinned by
  `gmiRettingerSidebarUi` and `gmiValidatorEditingUi`; moving to `aria-disabled` changes semantics (O3).
- **3D popup close** (`Tooltip3D.js`): file restored to the pre-styling state by the accepted V24 decision; no 3D overhaul.
- **Filename copy**: the `title` carries the live copy status beside a `role="status"` text.
- **Profilanalyse terrain refetch**: compact surface; text button whose `title` describes the action.
- Text buttons with a supplementary `title` (for example «Vis alle», «Nullstill måling», Gemini «Koble fra») are allowed
  by `AGENTS.md` and unchanged.

## 4. Verification

Selected level: **expanded** (shared UI component addition used across modules; no state, validation, export or
source-safety change).

**Production build (Vercel-faithful).** Task-owned `git clone --shared` of `669e318` in `%TEMP%\gmi-u10` with a real
copy of the installed `node_modules` (robocopy, no junction). Baseline `669e318` built first with plain `npm run build`
→ «Next.js 16.4.5 (Turbopack)», exit 0; then the working-tree changes were copied in (byte-compared) and rebuilt the same
way, exit 0. The built chunk contains the new `aria-label` of the measuring tool and no former `title`. Browser checks used
`next start` on free ports 50108 (baseline) and 51775 (changed), headless Chrome, serially. No Webpack build.

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npx --no-install eslint` on the 13 changed components and the 4 changed tests | 0 errors; 4 pre-existing warnings in untouched code (`LayerDataTable` TanStack compiler skip, three `MapInner` hook dependencies) |
| Source contracts | `node --test --test-concurrency=1` on `designTokensContract`, `appInfoUiContract`, `wizardTransactionContract` and the 32 Node suites that read the touched components (validation-v2 A6/A7/A8.1, Gemini presentation, Rettinger, highlight panel, map toolbar, delivery planning, …) | **318/318 pass** |
| Guard effectiveness | The three U10 contracts run against the exported `669e318` tree | Tooltip contract **fails** on the baseline (Gemini zoom button); glyph and status-hue contracts pass there too (state already compliant) |
| Before/after probe **[B]** | `probe.mjs` (scratchpad, synthetic photos) at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050, 1707×860 | Import preview «Vis stort»: before 20×20 px, `position: static`, no surface, border or radius, native `title`, no shared tooltip. After: 32×32 px Standard / 36×36 px Large, absolute 8 px from the image's right and bottom edge, inside the image box, 1 px border, 6 px radius, icon offset 0 px, shared tooltip «Vis stort», no `title`, at all 7 sizes. Workspace «Om appen» trigger: 36/40 px unchanged, icon offset 0 px, shared tooltip shown on hover, no `title` |
| Affected browser suites, run 1 (serial, changed build) | `PHOTO_UI_URL=… node --test --test-concurrency=1` buttonConsistencyUi, shellAccessibilityUi, photoImportWizardUi, photoExportFlowUi, photoDeliveryIntentUi, photoDeliveryExclusionUi, photoDeliveryDefaultsUi, photoWorkspaceStacksUi, gmiR4UxPolishUi, layerDataTableGeometryUi, gmiEditValidationUi, photoHyperlinkReviewWritableUi, geminiReferenceBrowser, geminiFilterBrowser, geminiWorkflowBrowser, geminiPopupBrowser, sizeTiersUi, sizeTiersBatch2Ui | 152 tests: **139 pass, 12 fail, 1 skipped** (private 148-photo corpus). 16 of 18 suites pass. Failures: (a) `photoDeliveryIntentUi` read the delivery option's native `title`: this batch's intended contract change, updated (§2.4); (b) `photoWorkspaceStacksUi`: 1 root failure plus 10 cascading subtests (see next rows) |
| Baseline check (`669e318`) | `photoWorkspaceStacksUi` unchanged against the baseline build | **Same failure**: 15 tests, 4 pass, 11 fail. Root: FOTO edit command bar 248 × 244.94 px at 1024×620 (limit 220 px). Identical numbers on both builds, so it predates this batch (O4) |
| Run 2 (changed build) | `photoDeliveryIntentUi` (updated) and a scratchpad copy of `photoWorkspaceStacksUi` without the 1024×620 viewport, so the later subtests are reached | `photoDeliveryIntentUi` **1/1 pass**. Stacks copy: 15 tests, **13 pass, 2 fail** (the «Flytt med klikk» subtest, whose edit count never reached 1, and its parent). The baseline build gives the **identical** 13/2 result and message with the same copy, so it is not caused by this batch. Investigated and fixed in the follow-up (§5.2): a test-harness assumption |
| Whitespace | `git diff --check` | Clean. Touched files keep their existing line endings (three were LF in the working tree and stay LF) |

**Screenshots** (inspected): [`20261203-152626-v2-batch4-u10-styling-closure-screenshots/`](20261203-152626-v2-batch4-u10-styling-closure-screenshots/).
It contains the import preview `before-`/`after-` at four sizes with both probe JSON files, and the consolidated tier set
from `sizeTiersBatch2Ui` (`tier-main`, `-validator`, `-rettinger`, `-foto`, `-delivery-package`, `-positioning-done` at
1280×720, 1366×768, 1920×1080 and 2560×1440). The Validator toolbar, Rettinger footer and inspector, wizard frames and
completion frame show no layout change from the accepted state.

**Deliberately omitted:** the full Node and browser regressions (release verification task), Webpack, Firefox and
Safari. Not separately exercised in a browser: the Gemini WMS card disclosure (needs a configured WMS; the markup and
classes are unchanged and the conversion is the same as the Gemini WFS header, which the Gemini suites cover), the
Lagmarkering up/down/reset buttons (covered by `geminiPopupBrowser`'s «Nullstill lagmarkering for Gemini WFS» and the
Node source contract) and the measuring tool close (name only).

## 5. Follow-up: operator decisions and O4 resolution

2026-12-03, after review of the sections above. The U10 implementation and the `AGENTS.md` design-standard changes are
approved. 1280×720 remains the minimum supported viewport.

### 5.1 Operator decisions

| Item | Decision |
| --- | --- |
| O1 colour normalisation (F10, F11) | Defer until after release |
| O2 remaining hand-drawn SVG (F12) | Defer until after release |
| O3 Data Table native `disabled` + `title` | Retain existing behaviour (stays in the U10 guard exemptions) |
| Legacy `--color-*` variables (F13) | Defer until after release |
| O4 `photoWorkspaceStacksUi` coverage at 1024×620 | Resolve now, without changing the accepted history-button dimensions or redesigning the FOTO command bar to meet 220 px at 1024×620 |

### 5.2 Findings

**O4: supported layout versus below-minimum resilience.** The «command groups» subtest applied one contract to four
viewports, including the 220 px height limit at 1024×620, which is below the supported minimum. At 1024×620 the bar is
248 × 244.94 px only because the accepted equal-width «Angre»/«Gjør om» pair (V15) wraps onto its own row. Every other
property already held there: inside the map, no horizontal overflow, three groups, every control reachable. The 10
cascading failures had a second, separate cause: the subtest aborted while still in Edit mode at 1024 px with one
staged edit, so every later subtest started in the wrong state.

**«Flytt med klikk»: test-harness issue, not an application defect.** Instrumented on the changed build, in the real
sequence at 1920×1080: the map spans x = 440–1344, but the solo photo's marker the test clicks sat at x = 1477. That
is outside the map, behind the FOTO inspector. `elementFromPoint` there returned the inspector's preview `<img>`, so the
click never reached the map and no edit was staged. In «Flytt med klikk» the marker correctly had
`pointer-events: none`, and the mode, the status text («Klikk i kartet der stack-3.png skal stå. Esc avbryter.») and
Escape all behaved as specified. The selection pan only keeps the *selected* photo in view, so whether an unrelated
marker is on screen depends on the zoom and pan left by earlier subtests. Batch 2 passed by coincidence of geometry.
There was no change to `PhotoEditLayer.js` or the click-move handler since that run.

**O4b: genuine application defect, below the supported minimum.** Reported, then approved and corrected (§5.5). Once the subtests ran, the
1024×620 check «selected photo stays clear of overlays» failed: the selected photo lands under the command bar.

- *Reproduction:* FOTO Edit mode at 1024×620 (the narrow-map layout applies at viewport widths 701–1150 px, so the bar spans the full map width from y = 160). Select a photo whose marker is beside the map: it starts just past the right edge (measured: pre-pan x = 668 and 962, client px, map x = 380–644, bar x = 388–636). After the pan it lands at x = 584, y = 177 or 310, inside the bar (y = 160–405). Screenshot: `o4-command-bar-1024.png`.
- *Cause:* `photoOverlayPadding` in `src/components/photos/PhotoMapController.js` reserves the band below the bar only if the selected point is horizontally within the bar ± 24 px, and it tests the point's **pre-pan** x. A point that starts beside the map fails that test, so no top padding is applied. `panInside` then brings it in horizontally only, and it lands under the full-width bar. The card band already uses the post-pan position (`landedY`); the bar band does not.
- *At supported sizes:* reproduced with the photo placed off the right edge, level with the bar, at 1280×720, 1366×768 and 1920×1080. The bar's right edge is 64 px from the map edge and the pan margin is 60 px, so the photo's centre lands 4 px right of the bar. It stays clickable (hit test passes) but about a third of the 30 px marker is under the bar's edge. This is cosmetic, not functional.
- *Recommended fix (needs approval, application behaviour):* test the bar band against the landed x, clamped like `landedY`, for example `const landedX = Math.min(Math.max(x, box.left + margin), box.right - margin);` and use `landedX` in the bar condition. Effect: such a photo lands below the bar instead of beside or under it, at every size. Add a Node unit test for `photoOverlayPadding` with an off-map point. Then remove the `todo` in `photoWorkspaceStacksUi`.
- One unconfirmed observation: in a scratch variant with the first four subtests skipped, the selected photo once landed under the «Bilder på kartet» card at 1366×768. It did not recur with the map settled before selecting, nor in any real-sequence run, so it may be a timing artefact of the modified sequence. It is recorded only.

### 5.3 Changes (test only; no application change)

`tests/photoWorkspaceStacksUi.test.mjs`:

- **Supported viewports** (1920×1080, 1366×768, 1280×720) keep the full layout contract: inside the map, no overflow, three groups, every control reachable, height ≤ 220 px, and the selected photo clear of overlays.
- **1024×620** is a documented below-minimum resilience check. It is strict on inside the map, no horizontal overflow, three groups and every control reachable, and gets a new bound, height ≤ half the map height (244.94 of 620 px). It is not held to the 220 px supported height.
- **The 1024 selected-photo check** was recorded and asserted in a separate subtest marked `todo: 'U10 O4b: …'`. It was executed and printed with its assertion message («# TODO») but did not fail the suite. *Superseded by §5.5:* the `todo` is removed, and the original assertion again applies at all four sizes.
- **Cleanup in `finally`:** the subtest now always restores 1920×1080 and leaves Edit mode, discarding the staged edit if present, so a failure there can no longer cascade. The success path is unchanged: Angre/Gjør om, then discard.
- **«Flytt med klikk»:** before activating the mode, the test waits for the selection pan and zooms out with the map's own zoom control (at most 4 steps) until the solo marker is the element hit at its centre. It then asserts that explicitly («the solo marker is a real click target before the mode starts»), which makes the «moves through other markers» premise verified rather than assumed. All existing functional assertions are unchanged.

### 5.4 Follow-up verification

Changed Turbopack production build (same clone and build as §4, `next start` on free port 51775, headless Chrome,
serial). No application file changed in the follow-up, so no rebuild was needed. The full regression was not run, as
instructed.

| Check | Result |
| --- | --- |
| Instrumented runs (scratchpad copies of the suite) | Located the «Flytt med klikk» click target (inspector image) and the O4b pan inputs and positions, as stated above |
| `photoWorkspaceStacksUi`, intermediate (cleanup and click-move fix, 1024 selection still strict) | 15 tests: **13 pass, 2 fail** (command subtest at 1024 «selected photo stays clear of overlays», plus parent). Every later subtest **ran and passed**, including «Flytt med klikk» |
| `photoWorkspaceStacksUi`, final | **16 tests: 15 pass, 0 fail, 0 skipped, 1 todo** (O4b, reported with its assertion message). All 14 functional subtests executed |
| `npx --no-install eslint tests/photoWorkspaceStacksUi.test.mjs` | Clean |
| `git diff --check` | Clean |

Screenshots: `o4-command-bar-1024.png` (resilience layout and the O4b overlap) and `o4-command-bar-1280.png` (supported minimum)
in the screenshot folder.

### 5.5 O4b correction (approved by the operator, 2026-12-03)

**Change.** In `photoOverlayPadding`, the command-bar band is now tested against the photo's predicted post-pan x, not
its pre-pan x: `landedX = clamp(x, map left + margin, map right − margin)`. That is exactly where `panInside` puts a
point beside the map, and it mirrors the existing `landedY` for the card band. Nothing else changed: the margins (60 px
pan, 32 px fit), the 24 px band tolerance, the 40/24 px clearance below the bar, the card rule and the narrow-map
minimum-span rule are all as before.

To unit-test it, the pure geometry moved unchanged, apart from the landed x, from the client component to
`photoOverlayPaddingFromBoxes({ box, bar, card, point })` in `src/lib/photos/photoMapFeatures.mjs`. That module already
holds the FOTO fit helpers and their Node tests. `PhotoMapController.js` keeps only the DOM measurement (map container,
`.photo-edit-command-bar`, `.photo-map-display-card`) and its two call sites. No CSS, command-bar layout, history-button
size or selection logic was touched.

**Effect.**

- *Photos already horizontally within the margins:* x is unchanged, so their padding is identical and there is no new panning.
- *Fits:* unaffected (no point).
- *Photos beside the map's left edge:* at supported sizes the landing x is still left of the bar band, so unchanged.
- *Photos beside the right edge, level with the bar:* they now land below the bar rather than 4 px beside it (supported sizes) or under it (narrow layout).

**Unit regression** (`tests/photoMapFeatures.test.mjs`, three tests). Geometry is the client-pixel boxes measured in the
production build at 1920×1080, 1366×768, 1280×720 and 1024×620; a small helper simulates Leaflet's `panInside`
landing.

1. **O4b:** both measured narrow-map cases now reserve the band below the bar (top padding 445 px) and land clear of it. The pre-correction rule, kept in the test as the reference, reproduces the overlap. At the three supported sizes, a photo beside the right edge and level with the bar lands clear of the bar *and* the card.
2. **No unnecessary panning:** for more than 1,000 points on a grid around each layout, the padding equals the pre-correction rule wherever the photo is horizontally within the margins. Fits are identical, and photos beside the left edge at supported sizes get no new vertical padding. A photo already clear of both overlays is not moved.
3. **«Bilder på kartet» card:** the card band still applies by the landing y (low photo: right padding 216 px, lands left of the card), is not added for a photo that lands above it, and the narrow-map rule still keeps the margin.

*Guard check:* run against a scratch copy of the module with the old rule, test 1 fails (as does test 3, whose
high-photo case depends on the bar band), so the regression is caught.

**Browser evidence** (scratch instrumentation of the real suite sequence, corrected build; client px):

| Size | Selected photo before → after the selection pan | Result |
| --- | --- | --- |
| 1920×1080 | (892, 540) → (892, 540) | No pan; unchanged |
| 1366×768 | (668, 384) → (668, 384) | No pan; unchanged |
| 1280×720 | (668, 360) → (668, 360) | No pan; unchanged |
| 1024×620 | (668, 573) → (584, 560) | Clear of the bar (bottom 413) and the card (bottom 540). The intermediate stack-2 selection lands at (440, 453): below the bar, left of the card, hit-tested clickable. Before the correction it landed at (584, 310) or (584, 177), under the bar |

Screenshots: `o4b-after-command-bar-1024.png` and `o4b-after-command-bar-1280.png` (before: `o4-command-bar-1024.png`).
The command bar and the equal-width «Angre»/«Gjør om» pair are unchanged.

**`photoWorkspaceStacksUi`.** The O4b `todo` subtest and its variable were removed. The original assertion
`selected photo stays clear of overlays` again applies at all four sizes, inside the command-group subtest. The
supported/below-minimum split of the layout assertions (§5.3) is kept.

**Verification** (Turbopack production build; full regression not run, as instructed):

| Check | Command | Result |
| --- | --- | --- |
| Build | Working-tree `src` synced to the clone `%TEMP%\gmi-u10` (all changed files compared, identical apart from line endings), plain `npm run build` | «Next.js 16.4.5 (Turbopack)», «Compiled successfully», exit 0 |
| Lint | `npx --no-install eslint` on `PhotoMapController.js`, `photoMapFeatures.mjs`, `photoMapFeatures.test.mjs`, `photoWorkspaceStacksUi.test.mjs` | Clean |
| Node | `node --test` on `photoMapFeatures` and the 9 other suites importing the module, plus `designTokensContract` | **162/162 pass** |
| Stacks suite, `todo` still present | `photoWorkspaceStacksUi` | 15 pass, 0 fail; the O4b `todo` subtest **passed** (✔), which allowed its removal |
| Complete stacks suite and affected map-positioning suites, final | `PHOTO_UI_URL=… node --test --test-concurrency=1` `photoWorkspaceStacksUi`, `photoMapFitUi` (overlay-aware fits at 1280×720 and 1366×768), `photoWorkspaceEditUi` (Edit-mode selection), `photoMarkerProvenanceUi` (display-card layout), `photoManualPlacementUi`, `photoWorkspaceUi` | **49 tests: 47 pass, 0 fail, 2 skipped, 0 todo.** `photoWorkspaceStacksUi` 15/15. The skips are `photoManualPlacementUi` and `photoWorkspaceUi`, which need the private real-file corpus |
| Synthetic substitutes for the skipped suites | `photoWorkspacePass1dUi`, `photoDirectionLayerUi`, `photoVisibilityToggleUi` (selection and Edit-mode pans) | **20 tests: 19 pass, 0 fail, 1 skipped** (EXIF orientation, private corpus) |
| Whitespace | `git diff --check` | Clean |

**Residual (below the supported minimum only; not changed).** This is predicted by the geometry simulation, not observed in any
suite run. On the narrow-map layout (viewport 701–1150 px wide), a photo that starts beside the map's right edge and level
with the bar now lands just below the bar, at about y = 445 at 1024×620. That point is within the «Bilder på kartet»
card's rectangle (y 223–540), and the card is drawn above the markers (`z-1000`). On a 264 px map the existing
narrow-map rule cannot clear the card sideways and keeps the margin. That rule is unchanged and predates O4b. It cannot
occur at supported sizes: the card band and the bar band do not overlap vertically there, and the unit test confirms
the card stays clear. A fix would clear the card vertically on narrow maps, landing below it. That is a separate
behavioural change and was not implemented. *Accepted by the operator as a known below-minimum limitation (§5.6).*

### 5.6 Final operator decision (2026-12-03)

| Item | Decision |
| --- | --- |
| O4b correction (§5.5) | **Approved** |
| Residual narrow-map card overlap (predicted, viewport widths 701–1150 px) | **Accepted** as a known below-minimum viewport limitation. Not a release blocker; no vertical card clearance is implemented |
| Minimum supported viewport | 1280×720 (unchanged) |
| Further U10 implementation or testing | None required. U10 is closed |

No code or tests were changed for this decision; only this report was updated.

## 6. Deferred styling items for post-release consideration

Recorded together, per the operator decisions (§5.1):

- **Colour normalisation (O1).** Map the near-palette neutrals in module CSS (F10: 96 hex literals, mainly `#e6f6f9`, `#dce3ea`, image-viewer greys, the `#568dc0`/`#1e4f80` badge) and the raw Tailwind status colours in JSX (F11: `LayerPanel`, `TestModeControl`, `PhotoEditBoundaryDialog`, `PhotoGmlSummary`, `PhotoWorkspaceInspector`, `ContactForm`, the AppInfo «Ny» badge) to `--gmi-*` and `--gmi-validation-*`. Do it in one pass, with before/after screenshots.
- **Hand-drawn SVG (O2).** Replace the `FileUpload` drop illustration and the Profilanalyse spinners with Phosphor (`UploadSimpleIcon`, `CircleNotchIcon`). Statistikk metric icons and the 3D popup stay out of scope unless those surfaces are reopened.
- **Legacy `--color-*` block (F13).** Remove the 11 unused «Modern Blue» variables from `globals.css`. This is a global base-style change and needs authorisation.
- *Not deferred, retained:* the Data Table view-mode buttons keep native `disabled` + `title` (O3). They stay named in the U10 guard exemptions.

## 7. Outstanding issues

- **O4b closed and approved** (§5.5, §5.6). **Known limitation (below the supported minimum, not a release blocker):** at viewport widths 701–1150 px, a photo beside the map's right edge and level with the FOTO command bar may land within the «Bilder på kartet» card's rectangle after the selection pan (predicted by the geometry simulation, not observed in a suite run). Accepted by the operator; 1280×720 remains the minimum supported viewport. No U10 work remains.
- **Manual acceptance pending:** the operator's Preview testing is planned for 2026-12-04. Suggested focus: Edit-mode selection of photos near the right map edge at 1280×720 and 1366×768. Check that the selected photo lands fully clear of the command bar and the «Bilder på kartet» card, and that photos already in view do not move.
- Real-file, Firefox/Safari and real OS-scaling checks were not run (synthetic fixtures, headless Chrome, emulated viewports). Automatic GML confirmation remains the recorded Batch 3 manual verification gap and was not reopened.
- The full Node and browser regressions are reserved for the release verification task.

## 8. Changed files and Git

Application:

- `src/components/photos/PhotoIconButton.js`
- `src/components/gemini-wfs/GeminiReferenceCard.js`
- `src/components/LayerManager.js`
- `src/components/validation-v2/ValidationV2Workspace.js`
- `src/components/LayerHighlightPanel.js`
- `src/components/ProductHeader.js`
- `src/components/gmi-edit/GmiChangeSetDetail.js`
- `src/components/LayerDataTable.js`
- `src/components/photos/PhotoEditCommandBar.js`
- `src/components/photos/PhotoDeliveryToggle.js`
- `src/components/photos/PhotoDeliveryCycleButton.js`
- `src/components/photos/PhotoImportPreview.js`
- `src/components/MapInner.js`
- `src/components/photos/PhotoMapController.js` (O4b, §5.5)
- `src/lib/photos/photoMapFeatures.mjs` (O4b, §5.5)

Documentation: `AGENTS.md`; this report and its screenshot folder
`docs/agent-reports/20261203-152626-v2-batch4-u10-styling-closure-screenshots/`.

Tests:

- `tests/designTokensContract.test.mjs`
- `tests/appInfoUiContract.test.mjs`
- `tests/photoExportFlowUi.test.mjs`
- `tests/photoDeliveryIntentUi.test.mjs`
- `tests/photoWorkspaceStacksUi.test.mjs` (follow-up, §5.3 and §5.5)
- `tests/photoMapFeatures.test.mjs` (O4b unit regression, §5.5)

Nothing was staged, committed, pushed or deployed, and no Git refs were changed in the repository. The six pre-existing
untracked report entries are preserved. The build clone `%TEMP%\gmi-u10` and the probes are outside the repository.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
