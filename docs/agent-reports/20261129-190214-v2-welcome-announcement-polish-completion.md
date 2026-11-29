# GMI Validator 2.0 welcome announcement polish

Completed 2026-11-29, Europe/Oslo, on `feature/photo-workspace` at `7d85b9b`.

## Changes

- `src/components/AppInfoModal.js` gives «Nytt» a dedicated dark hero with the suggested eyebrow, a large 2.0, the supporting headline and the subtitle. It uses the existing navy and cyan tokens and a decorative partial ring. The accessible release heading is «GMI Validator 2.0».
- The article begins with the existing introduction, 8 px below the hero at both checked sizes. The duplicate card title is gone, and the section spacing is tighter. A source comparison against HEAD confirmed that every approved article paragraph and feature heading is verbatim, including the concluding documentation commitment and Kontakt invitation.
- `src/app/globals.css` drops the superseded «Nytt»-specific desktop spacing rules. `tests/appInfoUiContract.test.mjs` checks the special hero, the article structure and continued use of the shared hero in the other four tabs.
- The other tab content, dialog and navigation code, privacy text, version metadata and history draft match HEAD. The active version and latest announcement remain 1.2.0.

## Focused verification

**Passed**

- `node --test tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs` passed 26 of 26 tests.
- `npx --no-install eslint src/components/AppInfoModal.js tests/appInfoUiContract.test.mjs`, `git diff --check` and `npm run build` passed. The build emitted a Browserslist data age advisory.
- The repository Chromium harness ran against local production servers on ephemeral loopback ports. At 1280×720 and 1366×768, the 128 px hero and full opening paragraph were visible on entry with zero horizontal overflow. The version rendered at 72 px. Computed contrast was at least 13.58:1 in the hero and 7.58:1 for the article text checked.
- Chromium's accessibility tree exposed the release at heading level 3 and the five feature headings and documentation heading at level 4. Verified arrow navigation and wrapping, Home and End, keyboard scrolling through the content to the final Kontakt invitation, Escape and focus return.
- Inspected the «Nytt» screenshots at both sizes. For «Om», «Versjonshistorikk», «Fremtiden» and «Kontakt», all eight screenshots matched the production baseline byte-for-byte at the same scroll position. The baseline used the `7d85b9b` application sources. The verification script and captures are under `%TEMP%/gmi-appinfo-polish-20261129-1858/`.

**Failed and resolved**

- The first test run reported two source assertions that selected the first `header` in the file. The release hero now uses a labelled section, leaving the dialog header assertions intact.
- The first screenshot comparison captured history at different scroll positions after the keyboard scrolling check. The rerun compared equivalent positions and passed.

**Skipped and remaining**

- Full regression and hosted Vercel Preview checks were outside the local polish verification. The privacy and release activation gates from the prior [completion report](20261129-183612-v2-release-introduction-completion.md) remain open.

The working tree contains the three scoped edits and this report. Existing untracked reports and screenshots were preserved. No files were staged, committed, pushed, restored, reset or stashed.
