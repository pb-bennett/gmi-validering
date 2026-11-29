# GMI Validator 2.0 release introduction

Completed 2026-11-29, Europe/Oslo. Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `d3c6ffd`.

## Content and files

- `src/components/AppInfoModal.js` uses the approved shorter «Nytt» copy in the existing article layout, including the documentation message and an invitation to use «Kontakt». The outdated screenshot and the 1.2.0 date and badge row were removed from the article. The modal header and shared tab hero continue to show the running version.
- «Om» has the approved subtitle, refreshed capabilities and the exact GMI/GML format clarification. The contractor paragraph includes photo preparation. The personal, purpose and privacy sections are preserved. «Fremtiden» lists «Brukerdokumentasjon» first, then «Bedre tilbakemeldinger», and retains the qualification about changing plans. «Versjonshistorikk» starts with «Nyeste versjon først.»
- `src/data/appReleases.mjs` holds the Part B4 title, summary and eight changes in `DRAFT_APP_RELEASE_2_0`, using the existing release shape with `releasedOn: null` and `announce: false`. The draft is outside `APP_RELEASES`. Its first entry still determines the running app version, and its latest announced entry still supplies the 1.2.0 popup decision. Prior entries and package versions are intact. The launch article and the history draft each hold their own approved copy.
- `tests/appInfoUiContract.test.mjs` updates the intentional copy contracts and checks screenshot removal. `tests/appReleases.test.mjs` covers the prepared entry and its exclusion from the live catalog. The keyboard, focus, privacy and earlier-release assertions remain in place.

## Verification

Focused verification for the text change. The production browser run used the repository Chromium harness against `next start` on an ephemeral loopback port.

**Passed**

- `node --test tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs` passed all 26 tests.
- `npx --no-install eslint src/components/AppInfoModal.js src/data/appReleases.mjs tests/appInfoUiContract.test.mjs tests/appReleases.test.mjs`, `git diff --check` and `npm run build` passed. The build reported an outdated Browserslist data advisory.
- Chromium verified all five tabs, keyboard arrow wrapping, Home and End, Escape, and focus return to the opener. A stored incomplete introduction opened «Om». A stored 1.1.0 acknowledgement opened «Nytt» once and wrote 1.2.0. The next navigation showed no popup, and history listed the five published entries.
- The isolated production build from `git archive d3c6ffd` reproduced the fresh-profile behavior. Both builds opened «Nytt» and recorded 1.2.0. The state-helper unit test opens «Om» when both storage keys are absent at decision time. The browser behavior predates the editorial changes and remains a Preview check.
- Chromium verified zero horizontal overflow and keyboard scrolling to the end of «Om» and «Nytt» at 1280×720 and 1366×768. Inspected the temporary screenshots at both sizes. The browser script and screenshots are in `%TEMP%/gmi-appinfo-20261129-1830/`.
- Compared the complete privacy section and the published catalog with HEAD, and all eight draft changes with Part B4 of the investigation.

**Failed and retried**

- The first browser run expected «Om» on a fresh profile and observed «Nytt». The baseline comparison established the same result before the edit.
- A simulated Enter on the opener did not activate it. The passing run used the focused opener's click to test that Escape restores focus. Actual keyboard events verified tab navigation and scrolling.
- The isolated baseline Turbopack build rejected a dependency junction outside its root. Retried with a physical dependency copy.

**Skipped**

- Full repository regression and browser suites unrelated to AppInfo were outside the requested verification scope.
- Hosted Vercel Preview verification remains pending. This task ran against a local production build.

## Release readiness

1. Verify the browser, proxy and upstream handling of Gemini WFS credentials, including storage and logging. Confirm what Google Street View receives on opening and verify the local FOTO processing claims. Update the verified «Om» privacy wording and `docs/privacy.md` together before publication.
2. On release finalisation, promote the existing draft entry to the top of `APP_RELEASES` with the actual publication date and `announce: true`. Update the version in `package.json` and both applicable fields in `package-lock.json` to 2.0.0, then update the release and announcement contracts. `CURRENT_APP_VERSION` will follow the catalog automatically.
3. On Vercel Preview, check the build identity and the expected version for that deployment. At 1280×720 and 1366×768, read and scroll «Om» and «Nytt», check tab navigation and focus return, and verify the history order. Before activation, confirm the 1.2.0 acknowledgement suppresses a repeat popup. On a release candidate with 2.0 activated, confirm that a returning 1.2.0 user receives «Nytt» once with 2.0.0, and check which tab opens in a fresh profile.

The working tree contains this report and the four implementation and test edits. Existing untracked reports and screenshots were preserved. No staging, commits, pushes, deployments or Git ref changes.
