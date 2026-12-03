# V2 styling – consolidated repair after the 3 December 2026 acceptance review

Date: 2026-12-03 · Branch: `feature/photo-workspace` · Base: `e9c9cab` (Batch 2) · Not committed or pushed.

Scope: investigation and implementation of review findings V01–V27 for Vercel Preview `e9c9cab`, following
`20261202-103727-v2-final-styling-ux-consolidated-plan.md`, `20261202-112812-v2-styling-batch1-completion.md` and
`20261202-150000-v2-styling-batch2-completion.md`. Batch 3 (S02, S04), the information-modal content review, the
statistics redesign and a 3D overhaul are out of scope and untouched. No validation, positioning, correction, export,
delivery, connection, authentication or credential behaviour changed.

## 1. Root cause: why Batch 2 passed its tests and failed on Vercel

### 1.1 Bundler hypothesis (Webpack vs Turbopack) — investigated first, not confirmed

Observed facts:

- `npm run build` is `next build`. Next.js 16.4.5 builds with **Turbopack** by default, which is what Vercel runs
  (no `vercel.json`, no bundler override). Batch 1 and Batch 2 were verified with `next build --webpack` in a copy
  whose `node_modules` was a junction; Turbopack refuses that layout ("files outside of the workspace root are not
  compiled"), which is why the earlier batches fell back to Webpack.
- I built `e9c9cab` three ways: Webpack (junction copy, as Batch 2), Turbopack in an archive copy with installed
  `node_modules`, and Turbopack in a full `git clone --shared` checkout with real `node_modules` (Vercel-faithful).
- A semantic CSS comparison (declarations per selector, per build) found the same declarations in both bundlers.
  Chunk order differs (for example `photoEdit.css` loads earlier under Turbopack), but no rule changed winner in the
  probed surfaces. The full-checkout Turbopack build adds only inert utilities generated from `docs/` and `tests/`
  by Tailwind's automatic source detection.
- The Batch 2 geometry (frames, inspectors, footers, history buttons) measured identically on both bundlers in
  headless Chromium 158.
- The deployed Preview CSS could not be inspected (Vercel Authentication returns 302; no Vercel CLI here).

Conclusion: the Webpack/Turbopack discrepancy is **not** the cause of the review findings. It is a verification
gap (the accepted build was never the shipped build), now closed by an AGENTS.md rule.

### 1.2 Actual causes

1. **Fail-open geometry.** Batch 2 replaced literal sizes with bare `var(--gmi-…)` tokens. If a token is unavailable
   when the rule is evaluated (token block not yet applied, a different chunk order, a cascade or `@layer` change,
   a typo), the declaration becomes invalid at computed-value time and falls back to `auto`/`initial`: auto-width
   (content-sized) inspectors, full-viewport fixed dialogs, footer buttons without height, and a title-row grid
   (`minmax(0,1fr) var(--gmi-control)`) that collapses so the close X wraps under the title. These are exactly the
   symptoms of V13, V14, V18, V19, V05–V08 and V10. Repair: **every size-token use now carries its Standard value as
   a literal fallback** (354 uses in 32 files, plus the frame/inspector expressions), enforced by a new contract.
2. **Content-sized docked inspectors.** Even with tokens present, `width` alone let wide content (Masseendring
   tables, long file names, open FOTO sections) widen the inspector. Repair: one fixed track (width, min/max width,
   flex basis) with `contain: inline-size`.
3. **Footer button recipe not robust.** The shared footer rule relied on the call sites for `display`, wrapping and
   SVG layout; Preflight's `svg { display: block }` put icons above labels in some wizards. Repair: the shared rule
   now owns `inline-flex`, `nowrap`, centring, height and icon size.
4. **Wide frame filled the browser window on a 27-inch monitor.** At realistic viewports (2048×1050, 1707×860: browser
   chrome plus 125/150 % scaling, both in the Large tier) the wide frame left 16 px margins. Repair: margin tokens
   `--gmi-wizard-margin-x/-y`: Standard keeps the accepted 16 px; the Large tier uses 4 % of the viewport (at least
   24/16 px). Review columns are proportional. (A first attempt applied 4 % on laptops too; the browser suites showed it
   shrank the accepted laptop frames, so it was limited to the Large tier.)
5. **Typography migration applied to compact surfaces.** Batch 2 mapped `text-xs` → `text-gmi-compact` etc. everywhere,
   including dense surfaces the operator wants compact. Repair: exact pre-styling classes (Git `19c0dfb`) restored on
   the listed surfaces, recorded as named exemptions.

### 1.3 Why verification missed them

- Verified with `--webpack`, not the shipped Turbopack build.
- Only the synthetic tier viewports (1920×1080, 2560×1440); never the realistic 27-inch browser viewports.
- Inspectors measured in empty/collapsed states with minimal fixtures; never Masseendring, open sections or long names.
- Tests re-measured token values (heights equal to the token) instead of visual criteria: equal pair widths, icon
  centring, borders, single-line labels, close position, frame margins.

## 2. Disposition V01–V27

| ID | Finding | Disposition |
|---|---|---|
| V01 | Layer-card names cramped | Fixed. Shared `.layer-card-header` grid for GMI/SOSI, FOTO and Gemini cards: name has the whole first row; metadata and actions share the second. Actions, accessible names and disclosure unchanged. |
| V02 | Validator Detaljer columns break words | Fixed. `break-all` → `break-words`, value column `min-w-24 max-w-48`; headings, counts, shares, results and qualifier labels single-line. Typography unchanged. |
| V03 | Data Table text too large | Fixed. Cells and headings back to `text-[10px]` on both tiers; toolbar keeps tokens; 28 px rows verified. |
| V04 | Profilanalyse cards too tall | Fixed. Card height 49 px; padding reduced, ID moved onto the code row, explanatory message removed from the card and placed in the shared tooltip on the status badge (focusable, `aria-describedby`, also `data-profile-message`); terrain symbols use the shared tooltip instead of native `title`. Pre-styling sizes restored. «Inspiser data» in the detail header no longer wraps. |
| V05–V08, V17 | Footer buttons: icon above text, uneven heights | Fixed in the shared footer rule (all five wizards and the review): one height per tier, `inline-flex`, centred, `nowrap`, label-dependent width, 16 px icon. |
| V09 | GMI/GML/Ikke pills too large | Fixed. Pills 10 px text, 40×20 px; row button 22 px. Inspector delivery-choice controls unchanged. |
| V10 | Sidebar close X moves | Fixed. Header grids give the close control an `auto` column; `.gmi-workspace-close` aligns top-right. |
| V11/V25 | Legends too large, «Markører»/«Miniatyrer» clipped | Fixed. 2D legend, 3D legend and FOTO «Bilder på kartet» at pre-styling sizes. With the 11 px type restored, both mode labels fit in the original 176 px card with no horizontal overflow (verified at 7 viewports). A wider card was tried and rejected: it covered map content at 1280×720 (FOTO Slice 2 and Street View suites). |
| V12 | FOTO list thumbnails small, loose text | Fixed. Thumbnail height follows the card's three text lines (4:3, cropped), text line-height 1.3, no gap. |
| V13 | FOTO inspector width varies | Fixed (fixed track + containment + fallback). Verified constant across 4 photos × collapsed/open sections × 7 viewports. |
| V14 | Rettinger inspector width varies (release blocker) | Fixed. Verified identical in empty, individual and Masseendring states at 7 viewports, no horizontal overflow, map ≥ 490 px, toolbar clear of the inspector. Validator's docked detail already uses a fixed inline width; unchanged. |
| V15 | «Angre»/«Gjør om» unequal, «Last ned» too low | Fixed. One fixed width for the pair (`4.6em + icon + padding`), bordered, centred icon; download button control+4 px. |
| V16 | Icons off-centre / not scaling | Fixed. `.photo-icon-button` centres its SVG (grid, `margin:auto`); map tools scale the glyph with the control via `--gmi-icon-glyph`. Measured offset 0 px. |
| V18 | Positioning «Endringer lagret» too large | Fixed. Receipt frame releases the step frame's min sizes; content-sized up to the completion token, with fallback. |
| V19 | «Gjennomgå bildelenker» fills the window | Fixed. Margin tokens + fallbacks + proportional columns (22 % / 1fr / 26 %). Measured margins: 224/42 px at 2048×1050, 68/34 px at 1707×860, 16 px on laptops. «Gjennomgå flere bildelenker» and «Kontroller i Validator» kept. |
| V20 | WFS dialog buttons and width | Fixed. 620 px responsive width, bordered secondary buttons, one footer height. Connection, authentication and password-manager markup untouched. |
| V21 | WMS dialog | Fixed. Same width and button treatment. Default-layer logic investigated: an empty layer field makes `handleSubmit` fetch GetCapabilities and use every listed layer, so the field is optional; label changed to «WMS-lag (valgfritt)» with accurate help text. |
| V22 | Datautforsker too large | Fixed. Data content at pre-styling sizes; title, subtitle, controls and tabs keep tokens; record cells top-aligned; action buttons `nowrap`. |
| V23 | Høydekontroll too large | Fixed. Pre-styling sizes restored (file identical to `19c0dfb`). |
| V24 | 3D popup differs from 2D popup | Restored the original 3D styling (file identical to `19c0dfb`). A shared component was not straightforward (different renderer and positioning), so no 3D redesign. |
| V26 | WFS layer actions unstyled | Fixed. Compact bordered secondary buttons, one height, two-column grid. Accessible names unchanged. |
| V27 | Sidebar filters too large | Fixed. Shared `LayerFilterSections` and `GeminiFilterGroups` at pre-styling sizes (identical to `19c0dfb`), so sidebar, Rettinger and WFS filters match. Headings, layer names and primary actions keep tokens; Validator rule list untouched. |

## 3. Decisions and deviations

- **Fail-closed tokens everywhere**, not only on the reported surfaces: the failure mode is shared, so the repair is
  too. CSS `var(--gmi-x, V)`; Tailwind `prop-[var(--gmi-x,V)]` (the shorthand `prop-(--gmi-x)` cannot carry a fallback).
- **Wizard frames:** the approved D5 sizes and the Standard (laptop) geometry are unchanged; only the Large-tier margin
  changed (deliberate contract update).
- **Compact exceptions** are explicit, named exemptions in `tests/designTokensContract.test.mjs` with the operator
  decision as the reason; they keep the exact `19c0dfb` classes rather than new tokens.
- **Profilanalyse status badges** keep their existing raw Tailwind status colours (pre-existing); converting them to
  the validation palette is a visual change outside this repair and is recorded for the styling audit.
- **Gemini card header buttons** (zoom/disclosure) still use native `title`; recorded for the styling audit.
- No new colours or variants were introduced.

## 4. Changed files

Application: `src/app/globals.css`, `src/app/page.js`, `src/components/{3D/Legend3D.js, 3D/Tooltip3D.js,
DataDisplayModal.js, InclineAnalysisModal.js, LayerDataTable.js, LayerFilterSections.js, LayerHighlightPanel.js,
LayerPanel.js, MapLegend.js, MapPaneToolbar.js, ProductHeader.js, Sidebar.js, WmsLayerModal.js, ZValidationModal.js}`,
`src/components/delivery/{DeliveryWizard.js, deliveryWizard.css}`, `src/components/gemini-wfs/{GeminiConnectionModal.js,
GeminiFilterGroups.js, GeminiReferenceCard.js, geminiPopup.css}`, `src/components/gmi-edit/gmiEdit.css`,
`src/components/photos/{PhotoCaptureMetadataDialog.js, PhotoCompletionDialog.js, PhotoCompletionRows.js,
PhotoCompletionTimePanel.js, PhotoEditBoundaryDialog.js, PhotoIconButton.js, PhotoImportWizard.js, PhotoLayerCard.js,
PhotoPositioningWizard.js, PhotoSourcesInfoDialog.js, photoCollectionPanel.css, photoCompletion.css, photoEdit.css,
photoExportWizard.css, photoGmi.css, photoHyperlinkReview.css, photoImageViewer.css, photoPositioningWizard.css,
photoWorkspace.css}`, `src/components/stats/StatsMap.js`, `src/components/validation-v2/{ValidationV2FieldDetailContent.js,
ValidationV2FieldInfoModal.js, ValidationV2FieldInspector.js, ValidationV2Workspace.js}`.

Tests (deliberate contract updates, no assertion removed): `tests/designTokensContract.test.mjs` (fallback-free
comparison, new frame/margin values, receipt min sizes, fixed inspector track, icon glyph hook, named compact
exemptions, **new** "size tokens fail closed" contract), `tests/helpers/sizeTokenFallbacks.mjs` (new),
`tests/appInfoUiContract.test.mjs`, `tests/layerHighlightPanel.test.mjs`, `tests/mapPaneToolbar.test.mjs` (compare the
source without fallbacks; V01 swatch class), `tests/deliveryWizard.test.mjs` (fallback), 
`tests/dataInspectorConstrainedHeight.test.mjs` (V22: back to the pre-Batch-2 `text-xs` assertion),
`tests/sizeTiersBatch2Ui.test.mjs` (Large-tier frame margins; Data Table cells 10 px on both tiers),
`tests/layerAnalysisUi.test.mjs` (V04: the profile finding is read from the focusable status badge, not card text).

Documentation: `AGENTS.md` (§7 rules and Vercel production verification), this report and its screenshot folder.

## 5. Verification

Selected level: **expanded** (shared CSS recipes, tokens and several modules), with a full Node regression because
the fail-closed pass touched 32 files.

Build (Vercel-faithful): full `git clone --shared` checkout of `e9c9cab` with real installed `node_modules`, working
tree changes copied in (diff stat identical to the repository), `npm run build` → "Next.js 16.4.5 (Turbopack)", exit 0,
no warnings. Rebuilt after each repair; all browser checks ran against `next start` of that build on a free port.

| Check | Command | Result |
|---|---|---|
| Lint | `npx --no-install eslint <changed JS/MJS>` | 0 errors; 2 pre-existing warnings (TanStack `useReactTable` compiler skip; `fieldDataRetry` dependency) |
| Focused source contracts | `node --test` on 13 token/recipe/layer/wizard contract files | 145/145 pass (after deliberate updates) |
| Full Node regression | `node --test --test-concurrency=1 "tests/*.test.mjs"` | 2700 tests: **2516 pass, 0 fail, 184 skipped** (private-corpus/env-gated) |
| Affected browser suites (28, serial) | `PHOTO_UI_URL=… node --test --test-concurrency=1` sizeTiersUi, sizeTiersBatch2Ui, buttonConsistencyUi, shellAccessibilityUi, layerDataTableGeometryUi, layerAnalysisUi, gmiEditWorkspaceUi, gmiBatchInspectorUi, gmiRettingerSidebarUi, gmiLayerFiltersUi, photoWorkspaceUi, photoWorkspaceEditUi, photoMapInteractionSlice2Ui, photoHyperlinkReviewUi, photoHyperlinkReviewWritableUi, photoPositioningUi, photoImportWizardUi, photoCompletionUi, deliveryWizardUi, photoExportWizardUi, wizardNavigationUi, photoLayerNamingUi, photoRemovalConfirmationUi, validatorDataTableSlice3Ui, streetViewUi, geminiReferenceBrowser, geminiWorkflowBrowser, geminiFilterBrowser | First run: 204 tests, 189 pass, **11 fail**, 3 skipped (5 suites) |
| Repair cycle (one) | Re-run of the 5 failing suites after fixes | sizeTiersBatch2Ui, streetViewUi, layerAnalysisUi, deliveryWizardUi, photoMapInteractionSlice2Ui: **all pass**; layerAnalysisUi and sizeTiersUi pass again on the final build |
| Acceptance probe, Rettinger/main | `verify.mjs` (realistic synthetic GMI: long file name, long Merknad, multi-link S_HYPERLINK) at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050, 1707×860 | **All checks pass**: inspector width identical in empty, individual and Masseendring states at every size, no horizontal overflow, map ≥ 490 px; «Angre»/«Gjør om» equal (91.2×28 / 102.4×32 px), bordered, one line, icon offset 0; download 36/40 px; close X 10 px from right, 8 px from top; Data Table cells/headings 10 px, rows 28 px; layer name has the full first row; map and layer icons offset 0 px |
| Acceptance probe, FOTO | `verify-foto.mjs` (4 photos × collapsed/open sections × 7 sizes; hyperlink review) | **All checks pass**: inspector width constant, no overflow; pills 10 px; legend 11 px, no overflow, both mode labels fit; thumbnails fill the row; close top-right; review margins (≥ 16 px laptops, ≥ 24 px Large), footer buttons one height and one line |
| Compact surfaces | `verify-compact.mjs` at 1366×768, 2560×1440, 2048×1050 | Profilanalyse card 49 px with 16 tooltip targets; Datautforsker 0 wrapped buttons; sidebar filters no horizontal overflow; screenshots inspected |
| Whitespace / line endings | `git diff --check`; `file` on every changed file | clean; all CRLF |

Screenshots (inspected): `docs/agent-reports/20261203-091409-v2-styling-consolidated-repair-screenshots/` (main, Rettinger
empty/object/Masseendring, FOTO, hyperlink review at Standard, Large and realistic 27-inch sizes; filters, Profilanalyse,
Høydekontroll, Datautforsker, Validator) plus the probe measurements as JSON.

Deliberately omitted: the full browser suite (≈ 87 files; risk is covered by the affected suites), and the Webpack build
for the final state (Turbopack is the shipped bundler). Not re-run on the final build: 23 of the 28 suites, which passed
on the previous build; the final changes after that run are limited to Standard-tier frame margins (returned to the
Batch 2 values those suites accepted), the FOTO map card width (returned to its original value) and two Profilanalyse
attributes/classes (`layerAnalysisUi` re-run). Not separately verified in a browser: the V02 Detaljer table (needs a rule
detail open; checked by markup review), V20/V21 dialog rendering (Gemini/WMS browser suites cover behaviour; layout by
markup review), V24 3D popup (restored to the exact pre-styling file).

## 6. Remaining risks and manual acceptance

- Deployed Preview CSS was not inspectable; acceptance on the new Vercel Preview is still required, at the operator's
  27-inch setup and a laptop.
- Bruksstatistikk was only partly reviewable (no database on Preview); Preview was not connected to production.
- Real-file acceptance (private corpora) was not run; synthetic fixtures only.
- Styling audit items: Profilanalyse status colours, Gemini card header buttons (native `title`).
- Not every browser suite was re-run on the final build (see §5); a full browser regression belongs to pre-release
  verification.
- Known build-environment fact: Turbopack builds require a checkout with real `node_modules` inside the workspace
  root; agent workflows that used junctioned copies must change (now in AGENTS.md).

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted
to GMI Validator and independent inspection of exported files. Production database imports must not be used for
testing.

## 7. Git status

Working tree modified on `feature/photo-workspace` (56 tracked files, 1 new test helper, this report and screenshots).
Nothing committed, pushed or deployed. Unrelated untracked files and the existing stash were left untouched.
