# M04 – Approved AppInfo text — completion

Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `00cabc3` (baseline as specified). The working tree was clean at the start. Nothing was staged, committed or pushed; the changes await review.

## Scope and outcome

The project owner's approved Norwegian text is now in all five AppInfo tabs (Om, Nytt, Versjonshistorikk, Fremtiden, Kontakt). Only text changed. Component structure, heading hierarchy, classes, tokens, opening behaviour and per-tab scrolling were left as they were.

- **Om:** the two «Hva er dette?» paragraphs are rewritten. Two list items are reworded: the Validator item no longer mentions FEIL/SJEKK, and the WFS/WMS item now ends «…, dersom du har tilgang til tjenestene». There are small edits to «Hvorfor finnes det?», «Hva er dette ikke?», «Hvem er jeg?» and «Hvem er du?». The privacy disclosures in «Nysgjerrig eller bekymret?», the privacy-documentation link and «Se kildekoden på GitHub» were already identical to the document and are unchanged.
- **Nytt:** there is a new subtitle and intro. The sections, in the document's order, are now «FOTO – håndtering av bildedokumentasjon», «Rettinger – redigering av GMI-data», **«Forbedret validering»** (new dedicated section), «Validator, Rettinger og FOTO», «Nye leveransemuligheter», «Eksisterende VA-data fra Gemini via WFS» and «Mer dokumentasjon kommer». The section markup follows the existing pattern; the new section has its own `aria-labelledby` id (`app-info-news-validering`).
- **Versjonshistorikk:** the 2.0.0 entry (`src/data/appReleases.mjs`) has a new title, summary and 10 change items. **`releasedOn: '2026-12-07'` is kept on purpose.** It is still shown as «7. desember 2026» and is to be set separately before production. Entries 1.2.0 to 1.0.0 are unchanged.
- **Fremtiden:** «Bedre tilbakemeldinger» (with its «Mulig» label) is removed. «Oppgradering av 3D-visningen» and «Forbedret kartpresentasjon i 2D» are added beside «Brukerdokumentasjon», and «Planene kan endres …» is kept.
- **Kontakt:** the intro now reads «Har du funnet en feil, eller har du en kommentar, …». The form labels, help text, error messages and success text in `ContactForm.js` were already identical to the document, and the file was not touched.

## Deviations and interpretations

1. **Source file name.** The task named `GMI-Validator-2.0-tekstgjennomgang-revidert.docx`, but that file does not exist. The only document in `C:/GitHub/gmi-validator-private/` is `GMI-Validator-2.0-tekstgjennomgang-endelig.docx` (saved 2026-12-08 12:11; no tracked changes or comments). I used it as the approved source. **Please confirm that this is the intended file.**
2. **Fremtiden status labels.** The document shows «Planlagt» once, under the page heading. The existing design gives each roadmap card its own status label, so each of the three cards now says «Planlagt». The alternative would be a single shared label, which would be a structural change.
3. **Not transcribed literally:** the `[Lanseringsdato]` placeholder (the existing date is kept, as instructed); the document's metadata lines such as «GMI Validator v2.0.0» (these are generated from `CURRENT_APP_VERSION`); and the screen-reader-only Kontakt heading «Tilbakemeldinger» (existing accessibility structure, not visible text).
4. The private Word document was only read from its private location. Neither it nor any extract is in the repository. Temporary extracts stayed in the session scratchpad.

## Text verification (observed)

- A script extracted every paragraph, heading and list item from the .docx and checked that each appears verbatim in `AppInfoModal.js`, `appReleases.mjs` or `ContactForm.js`, with markup stripped. Only the items in deviations 3 and 1 above are not found literally, plus two expected cases: hero titles held in JSX attributes, and the privacy-link sentence, which `<a>` splits. Both were checked by hand.
- A reverse script checked that every visible text node in the AppInfo tab components, and every 2.0.0 catalogue string, occurs in the document. The only result was the `sr-only` heading above.

## Changed files

- `src/components/AppInfoModal.js`: text for Om, Nytt, Fremtiden and Kontakt; the new Nytt section; the replaced roadmap card.
- `src/data/appReleases.mjs`: 2.0.0 title, summary and changes (date unchanged).
- `tests/appInfoUiContract.test.mjs`: text assertions updated to the approved wording. The roadmap contract now asserts three «Planlagt» cards and the absence of «Bedre tilbakemeldinger»/«Mulig». The Kontakt intro is asserted in full.
- `tests/appReleases.test.mjs`: 2.0.0 assertions updated (title, summary, 10 changes). The existing guards are kept: revised-GMI-only verification wording, and no «GMI-filer»/«Gemini-kompatibel»/«sertifisert» in the history entry. The date assertion is unchanged.
- `tests/appInfoReleaseUi.test.mjs`: the browser test's 2.0.0 change count now follows `APP_RELEASES[0].changes.length` instead of a hard-coded 8.

Working-tree line endings were restored to CRLF (`w/crlf`, matching siblings under `core.autocrlf=true`) after scripted edits. `git diff` shows only content changes.

## Commands and results

Testing level: **Focused** (text-only change to one component and the release catalogue). Full regression was not run, as instructed.

| Check | Result |
| --- | --- |
| `node --test tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs tests/designTokensContract.test.mjs` | 47 passed, 0 failed, 0 skipped (also re-run after the CRLF restore) |
| `npx --no-install eslint` on the 2 source and 3 test files | clean |
| `git diff --check` | clean |
| Production build: isolated `git clone --shared` of `00cabc3` plus this diff, hard-linked real `node_modules`, plain **`npm run build` (Next.js 16, Turbopack)** | succeeded |
| `next start -p 3124` on that build, then `PHOTO_UI_URL=http://localhost:3124 node --test tests/appInfoReleaseUi.test.mjs` | 1 passed. This covers automatic opening, independent per-tab scroll restore, scroll reset after closing, keyboard tab navigation, the privacy link href, the 2.0.0 date and change count, the 2.0 announcement migration, and fit/no-overlap/no-horizontal-overflow/scroll-to-end for all five tabs at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050 and 1707×860 |
| Visual inspection (screenshots of all five tabs, scrolled through, at 1280×720; top of each tab at 2560×1305) | Layout and hierarchy match the existing design. The new Nytt section and the three roadmap cards render consistently, older history entries are present, and the privacy link and GitHub button are intact |

The server was stopped after use. Screenshots are kept only in the session scratchpad.

Omitted on purpose: the full Node and browser regression suites. No Validator rules, Rettinger, FOTO, statistics, consent or export code was touched.

## Remaining risks and manual acceptance

- The owner should confirm the source-file substitution (deviation 1) and the per-card «Planlagt» labels (deviation 2).
- The release date is still `2026-12-07` and must be set before production deployment.
- Manual read-through of the tabs in the Preview deployment by the project owner is still outstanding.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Git status

Five modified files and this report are uncommitted on `feature/photo-workspace`. Nothing has been committed, pushed or published pending review.
