# GMI Validator 2.0: AppInfo text, first-visit behaviour and export format wording

Completed 2026-12-03, Europe/Oslo. Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, starting and current HEAD `ba4fc2e`. The work implements the [final AppInfo review](20261203-191830-v2-appinfo-release-introduction-final-review.md) with the operator's decisions D1–D10. No subagents. Nothing was staged, committed or pushed, and 2.0 was not activated.

**Operator decision (2026-12-03):** A, B and C are approved. The «Fullfør opplysninger» label inconsistency is resolved in the follow-up section C2 below. The first-visit storage ordering constraint (risk 6) is accepted, protected by the source contract.

## Changed files

| File | Part | Change |
|---|---|---|
| `src/components/AppInfoModal.js` | A | Text only in «Om», «Nytt» and «Fremtiden». No markup, class or token changes apart from two new `<p>` elements that reuse the pattern of their sections |
| `src/data/appReleases.mjs` | A | `DRAFT_APP_RELEASE_2_0`: summary and changes 3, 4, 5 and 7. Released entries, version, `announce` and `releasedOn` unchanged |
| `src/lib/appInfoState.mjs` | B | `readLegacyStoragePresence()`. `decideAutomaticAppInfo` takes an optional `legacyStoragePresent` snapshot |
| `src/lib/store.js` | B | `export const persistedStorageAtLoad = readLegacyStoragePresence();` before `create()` |
| `src/app/page.js` | B | Passes `persistedStorageAtLoad` to the decision. Comment updated |
| `src/lib/photos/export/photoExportRules.mjs` | C | Presentation title and hint of the `gemini-legacy2019` card |
| `tests/appInfoState.test.mjs` | B | Five new tests |
| `tests/appInfoUiContract.test.mjs`, `tests/appReleases.test.mjs` | A | Deliberate text contract updates plus new guards |
| `tests/photoExportWizard.test.mjs`, `tests/photoExportWizardUi.test.mjs` | C | Deliberate label contract updates plus a guard against compatibility wording |
| `src/lib/photos/photoCompletion.mjs` | C2 | `PHOTO_COMPLETION_TARGETS` labels read from `PHOTO_EXPORT_PROFILE_METADATA[value].title` |
| `src/components/photos/photoCompletion.css` | C2 | Target select `max-width: 240px` → `22em` so the longer title is not clipped |
| `tests/photoCompletion.test.mjs`, `tests/photoCompletionUi.test.mjs` | C2 | Deliberate label contract update, parity with the picker titles, and a fit check in the browser |

---

## A. Content corrections

### Findings and changes

The section 4 wording was implemented with the operator's decisions applied. The operator's D6 and D7 wording was used verbatim.

- **«Nytt»:**
  - The ingress adds «Originalfilene endres ikke.»
  - The FOTO paragraph distinguishes what GML supports from what is guaranteed: «I GML er hvert bilde et eget objekt med egen posisjon, og det kan også ha retning og opptakstid.» This follows the export rules: direction is optional for AsBuilt and capture time is only recommended for the Gemini profile (`photoExportRules.mjs:14-19`).
  - Rettinger now says «Rett feltverdier i GMI-data».
  - The Validator section names the proposed version «med rettinger og bildevalg» and the three LOK/TOP actions.
  - Leveranse limits the verification statement to revised GMI: «Før nedlasting kontrolleres det at revidert GMI bare inneholder de tilsiktede endringene, og at resten av innholdet fra den opprinnelige GMI-filen er uendret.»
  - Gemini WFS stays as a highlight (D5, provisional), with WMS named as an existing map layer.
  - The documentation paragraph now reads «vil jeg derfor lage» (D1, D2).
- **«Om»:**
  - «Hva er dette?» now reads «å utforske og kontrollere VA-innmålingsfiler, rette feltverdier i GMI-data og klargjøre reviderte leveranser».
  - The «kildegrunnlag» sentence is merged.
  - List items «Rette feltverdier i GMI-data i Rettinger» and «Hente VA-data fra Gemini WFS og vise kartlag fra Gemini WMS som referanse».
  - The operator's recipient-compatibility paragraph (D6) is in «Hva er dette ikke?».
  - Privacy now states that photo metadata travels with attached photos («metadata som finnes i bildefilene»), and gives the operator's session-persistence paragraph (D7).
  - The Kontakt paragraph adds «Navn og e-post kan huskes i nettleseren til neste henvendelse.» It is a separate sentence, so the existing pin «appversjonen legges til av serveren» still holds.
- **«Fremtiden»:** «Planlagt» replaces «Prioritert». The usage statistics project is not mentioned (D2).
- **2.0 draft:**
  - Summary and item 3 now say «GMI-data» instead of «GMI-filer».
  - Item 4 says «foreslåtte versjonen med rettinger og bildevalg», plus the three LOK/TOP actions.
  - Item 5: «GML kan lages i tre formater», scoped GML, and «Revidert GMI kontrolleres før nedlasting». No format names, so no compatibility claim.
  - Item 7 adds larger text on large screens and labelled Angre/Gjør om.
- **Unchanged by decision:**
  - The public privacy link (D8).
  - «over seks år» (D9).
  - Version, `announce` and release date (D10).

### Text contract changes (deliberate)

- `appInfoUiContract.test.mjs`:
  - The Om opening, the «kildegrunnlag» sentence, two list items, the seven changed Nytt paragraphs and the «Planlagt» label are updated to the new text.
  - New pins: the D6 paragraph, the D7 paragraph, the photo-metadata sentence and the contact sentence.
  - New guards: «Nytt» does not contain «vi», «prioritere», «direkte i GMI-filen», «rettede versjonen» or «Endringene kontrolleres før nedlasting». «Fremtiden» does not contain «Prioritert» or «bruksstatistikk». The modal does not contain «Gemini-kompatibel» or a certification claim.
  - All earlier privacy, structure, hero, keyboard and focus assertions are retained.
- `appReleases.test.mjs`: new assertions for draft items 4 and 5 and against «GMI-filer» or compatibility wording in the draft. The 1.2.0 and catalogue assertions are unchanged.

---

## B. First-visit behaviour

### Reproduction and cause (observed)

I built the unchanged `ba4fc2e` sources with plain `npm run build` (Next.js 16.4.5, Turbopack) and served them with `next start` on a loopback port. A Chrome profile from the repository harness was instrumented to log every `localStorage` read and write of the two keys.

- **Fresh profile: «Nytt» opened.** Reproduced.
- **Write order in the log:**
  1. `getItem('gmi-validator-storage')` returns absent at about 289 ms (Zustand hydration).
  2. `setItem('gmi-validator-storage')` is called from `setState` during **module evaluation** of the store chunk.
  3. A second `setItem` comes from a component effect.
  4. Only then does `decideAutomaticAppInfo` read the key, find it present, and choose «Nytt».
- **Source of the first write:** `src/lib/store.js:3590-3592` calls `useStore.setState({ hydrated: true }, …)` while the module loads. Hydration from `localStorage` is synchronous, so this always happens, and the persist middleware writes the key.

The review's hypothesis (child effects write first) was partly wrong. A child effect does write first, but the decisive write happens earlier, when the store module itself loads. No component ordering in `page.js` could have avoided it. The old comment «before the heartbeat can create the legacy key» did not hold.

### Fix

`store.js` records whether `gmi-validator-storage` existed, using `readLegacyStoragePresence()` **before** `create()`. That is the only point that precedes every write from this page load. The page passes this snapshot to `decideAutomaticAppInfo` as `legacyStoragePresent`.

- The snapshot is used only when no valid AppInfo state is stored.
- Stored AppInfo state still decides everything else: acknowledgement, the pending introduction and new announcements.
- Without readable storage, the visitor counts as new. This matches the earlier behaviour with `storage: null`.
- No storage is cleared, migrated or rewritten by the fix.
- Manual opening is untouched; no defect was found there.

### Verification

Production build of the fixed tree (plain `npm run build`, Turbopack), served with `next start` on a loopback port. Each scenario used a fresh harness profile. «Reload» is a second navigation, and «manual» is a click on the start screen's «Om appen» button after that reload.

| Scenario | Baseline `ba4fc2e` | Fixed: automatic | Reload | Manual | Stored AppInfo state afterwards |
|---|---|---|---|---|---|
| Fresh profile | **Nytt** | **Om** | none | Om | `introSeen: true, lastSeenAnnouncement: 1.2.0` |
| Legacy key only (pre-1.1 visitor) | Nytt | Nytt | none | Om | same |
| AppInfo acknowledged 1.2.0 | none | none | none | Om | unchanged |
| AppInfo acknowledged 1.1.0 | (not separately run) | Nytt | none | Om | `1.2.0` |
| AppInfo with introduction not seen | (not separately run) | Om | none | Om | `introSeen: true` |
| Legacy key with a setting (`minOvercover: 1.8`) | — | Nytt | — | — | setting still `1.8` |

Unit tests added in `tests/appInfoState.test.mjs`:

- A first visit opens Om even when the key was already written.
- A returning visitor without AppInfo state opens Nytt.
- The snapshot never overrides stored AppInfo state (acknowledged, older announcement, pending introduction; no writes when acknowledged).
- `readLegacyStoragePresence` handles a missing `window`, a present key, a missing key and a throwing `localStorage`.
- Source contract: the snapshot precedes `create(`, the persist name equals `LEGACY_STORAGE_KEY`, and `page.js` passes the snapshot.

The browser suites that start from a fresh profile dismiss the popup through «Lukk Om appen», which does not depend on the tab. All of them passed against the fixed build (results below).

---

## C. Export format wording

### Change

`PHOTO_EXPORT_PROFILE_METADATA['gemini-legacy2019']`:

| | Before | After |
|---|---|---|
| title | «Gemini-kompatibel Skråfoto 2019» | «Skråfoto 2019 – tilpasset Gemini VA» |
| destination (hint) | «Til import i Gemini VA og GeoFoto.» | «Format tilpasset import i Gemini VA. Import bør kontrolleres i mottakersystemet.» |

GeoFoto is no longer named; the evidence comment records that GeoFoto was not part of the documented import. The following are unchanged:

- The `gemini-legacy2019` identifier and the `Anbefalt` badge.
- `primary` tier and default selection (`deliveryPlan.mjs:340`).
- `PHOTO_EXPORT_PROFILES`, `PHOTO_EXPORT_REQUIREMENTS`, `PHOTO_EXPORT_SCHEMA_REQUIREMENTS`, `PHOTO_EXPORT_IMPORT_EVIDENCE` and serializers.

The title is read wherever the format card and the review's format line appear (`PhotoExportDeliveryStep.js`, `DeliveryWizard.js:70`).

### Contract changes (deliberate)

- `photoExportWizard.test.mjs`: the card titles are updated. New assertions pin the exact hint and ensure that no card title or hint contains «kompatibel», «GeoFoto», «sertifisert» or «godkjent».
- `photoExportWizardUi.test.mjs`: the two label assertions in the review step are updated.

### Observation, now resolved (C2)

`PHOTO_COMPLETION_TARGETS` labelled the same format «Gemini VA» in the «Fullfør opplysninger» target select (`src/lib/photos/photoCompletion.mjs:13`). This did not match the picker label as AGENTS.md «Wording» requires. The first pass left it unchanged; the operator then approved the change in C2.

## C2. «Fullfør opplysninger» target labels

### Change

- `PHOTO_COMPLETION_TARGETS` now takes every label from `PHOTO_EXPORT_PROFILE_METADATA[value].title`. The module already imported this metadata for `tier`, so no new dependency was added. The select now shows «Skråfoto 2019 – tilpasset Gemini VA», «Skråfoto 2019 (standard)» and «Norsk Vann AsBuilt 5.2», the same titles as the export picker. The two advanced labels were already identical and are unchanged.
- The values, their order, the tiers, the «Flere formater» group, the default `gemini-legacy2019` and the `onConfigChange` behaviour are unchanged.
- **Width:** I measured the Roboto text in headless Chrome. The new label is about 208 px wide at 13 px (Standard) and about 240 px at 15 px (Large). With the select's 16 px padding, border and native arrow, it would have been clipped by the old `max-width: 240px`. `.photo-completion-target select` now uses `max-width: 22em` (about 286 px Standard, 330 px Large). It scales with the tier font, so no new token is needed. The rule stays scoped under `.photo-completion-target`. The ≤700 px rule (`max-width: none`) is unchanged.

### Contract changes (deliberate)

- `photoCompletion.test.mjs`: `'Gemini VA'` is replaced by the three canonical titles, plus a parity assertion that every target label equals the export metadata title.
- `photoCompletionUi.test.mjs` (hub-open test): asserts the selected option text «Skråfoto 2019 – tilpasset Gemini VA». It also asserts that the measured text width plus 20 px for the arrow fits inside the select's content box.
- Unchanged: the help text «Bare dato eksporteres ikke til Gemini VA» names the recipient, not the format, and stays pinned.

---

## Verification summary

Testing level: **expanded** for B (shared store module and start-up behaviour), **focused** for A and C. Full regression was deliberately not run, as instructed.

**Build:** plain `npm run build` (Next.js 16.4.5, **Turbopack**) in this checkout with its installed `node_modules`. Both the baseline (for reproduction) and the final tree built successfully. The browser checks ran against `next start` on loopback ports 4317 (baseline) and 4318 (fixed). Both servers were started by this task and stopped afterwards; the port is confirmed free. `.next` in the checkout now holds the build of the modified tree.

**Passed**

| Command | Result |
|---|---|
| `node --test --test-concurrency=1 tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs tests/photoExportWizard.test.mjs tests/photoCompletion.test.mjs tests/designTokensContract.test.mjs` | 122 passed, 1 skipped |
| `node --test --test-concurrency=1` over the 19 non-browser test files that import the store | 191 passed |
| `PHOTO_UI_URL=… node --test --test-concurrency=1 tests/photoExportWizardUi.test.mjs` | 9 passed |
| `PHOTO_UI_URL=… node --test --test-concurrency=1 tests/deliveryWizardUi.test.mjs` | 18 passed |
| `PHOTO_UI_URL=… node --test --test-concurrency=1 tests/sizeTiersBatch2Ui.test.mjs tests/photoPositioningUi.test.mjs` | 2 passed, 1 skipped |
| `npx --no-install eslint` on the 6 changed source files and 5 changed test files | exit 0, no findings |
| `git diff --check` | clean |
| First-visit reproduction script (baseline and fixed; table in B) | as tabled |
| AppInfo layout script: Om, Nytt, Fremtiden and Versjonshistorikk at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050 and 1707×860 | 28 of 28: dialog inside the viewport, no horizontal overflow in the scroll area or page, no text overflow, last element reachable by scrolling |

**Screenshots inspected:**

- «Om» at 1366×768 at «Hva er dette ikke?» and the privacy section; «Nytt» at 1280×720 (top) and 2560×1440 (bottom). The new paragraphs use the section's existing typography and spacing. Hero and cards are unchanged.
- Delivery wizard at 1280×720: the format card «Skråfoto 2019 – tilpasset Gemini VA» with «Anbefalt» fits on one line, and the Kontroll step is unchanged.
- The AppInfo script and screenshots are in `C:\Users\furr_\AppData\Local\Temp\claude\s\748386140233\scratchpad\` (`appinfo-repro.mjs`, `appinfo-layout.mjs`, `repro-baseline.txt`, `repro-fixed.txt`, `layout.txt`, `appinfo-shots\`). The delivery screenshots are in `…\scratchpad\delivery-shots\`.

**Skipped (not failures)**

- `photoCompletion.test.mjs` private corpus test: `PHOTO_GML_FIXTURE` is not set (opt-in private corpus).
- `photoPositioningUi.test.mjs` «real 148-photo import»: private corpus not configured.
- Full Node and browser regression: deliberately omitted per the task.
- Hosted Vercel Preview: scheduled for operator testing on 4 December.

**C2 follow-up (focused, 2026-12-03)**

| Command | Result |
|---|---|
| `node --test --test-concurrency=1 tests/photoCompletion.test.mjs tests/photoExportWizard.test.mjs tests/designTokensContract.test.mjs` | 91 passed, 1 skipped (private corpus) |
| Plain `npm run build` (Next.js 16.4.5, **Turbopack**) of the current tree, served with `next start` on loopback port 4319 | built; server started and stopped by this task, port confirmed free |
| `PHOTO_UI_URL=… node --test --test-concurrency=1 tests/photoCompletionUi.test.mjs` | 13 passed, 1 skipped (private corpus). Covers the new label/fit check at 1680×900 (Large), the target switch, and the constrained-screen and laptop-size header checks |
| `npx --no-install eslint` on `photoCompletion.mjs`, `photoCompletion.test.mjs`, `photoCompletionUi.test.mjs` | exit 0 |
| `git diff --check` | clean |

No screenshot was taken for C2. At Standard tier the fit follows from the measured 208 px against roughly 270 px of content width; the browser fit assertion ran only at Large tier. No full regression, as instructed.

**Failed:** none. The background-server exit notices came from this task stopping its own servers.

## Remaining risks and manual acceptance (Vercel Preview, 4 December)

1. In a new private window or a cleared site profile on Preview, the automatic popup must open «Om». With an existing 1.2.0 acknowledgement, no popup may appear. Reload must not reopen it. «Om appen» must still open «Om».
2. Read «Om», «Nytt» and «Fremtiden» at 1280×720 and 1366×768, and on the 27-inch setup.
3. Check the export format card and its hint in FOTO «Eksporter…» and in «Eksporter leveranse».
4. D5: confirm the Gemini WFS highlight after hosted WFS verification. If it fails, use the softer variant in the review (§4.1).
5. Activation (D10) remains separate. When 2.0 is promoted, a returning 1.2.0 user should get «Nytt» once. A first-time visitor should get «Om», and «Nytt» stays reachable as a tab.
6. Residual risk for B, **accepted by the operator**: the snapshot relies on `store.js` being the first writer of `gmi-validator-storage`. A source contract now pins the snapshot before `create(`. A future module that writes this key earlier would bypass it.
7. C2: check that the «Mål» select in «Fullfør opplysninger» shows the full «Skråfoto 2019 – tilpasset Gemini VA» at 1280×720 on Preview.

## Git status

Branch `feature/photo-workspace`, HEAD `ba4fc2e`. Fifteen tracked files are modified, as listed above (eleven from A–C, four from C2). `.next` holds the Turbopack build of the current tree. The six older untracked entries and the AppInfo investigation report `20261203-191830-…final-review.md` were preserved. This report is new and untracked. No staging, commits, pushes, merges, deployments, version or statistics changes.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
