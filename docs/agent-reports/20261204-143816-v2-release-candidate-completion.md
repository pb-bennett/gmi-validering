# GMI Validator 2.0.0 release candidate

Prepared on 4 December 2026 (Europe/Oslo) in `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, starting and current HEAD `3812dc3`. Planned production release is Monday, 7 December 2026. The candidate is verified locally and ready for visual acceptance on Vercel Preview once it is published there.

## Changes

- **M01.** Om, Nytt, Versjonshistorikk, Fremtiden and Kontakt each restore their own scroll position when selected with the keyboard or pointer. New tabs start at the top. Closing Om appen clears the positions from memory.
- **M02.** Gemini WFS uses the shared validation error panel for connection errors with the existing Norwegian wording and alert semantics. Gemini WMS already uses the error panel for failed connections, which the production browser test confirmed. The WFS storage notice and connection guidance retain their informational styling.
- **M03.** Removed both labels of the map-centre action, its icon and the callback through FOTO, the page and the map. The control had no separate tooltip handler. Existing map-click placement, «Flytt med klikk», direct dragging and keyboard placement use the shared positioning logic. Tests now use those entry points. The only documentation mentions of the removed action are historical planning and completion records, superseded by this report.
- **Activation.** Package metadata, lockfile and AppInfo agree on 2.0.0. The approved eight-item entry is first in the six-version history, dated 2026-12-07 and marked for announcement. Its future release date leaves the complete history and announcement available for Preview. A fresh profile opens Om. An eligible profile with the 1.2.0 acknowledgement opens Nytt once. The approved Gemini WFS highlight remains in Nytt and the history. The README carries the 2.0.0 production status for Monday's merge, and the development guide removes the obsolete pending WFS statement.
- **Privacy.** Om links to the [public privacy document](https://github.com/pb-bennett/gmi-validering/blob/main/docs/privacy.md). The destination returned HTTP 200, and the remote `main` ref matched the local reference inspected for the file. The live link serves the current main-branch document until the merge. The candidate already contains the updated document, including FOTO and Gemini data flows, at the same path. The README uses its existing branch-relative link. Confirm the updated text on the public link after merge.

## Operator acceptance on Vercel Preview at 3812dc3

- First-visit introduction and reload behaviour passed.
- Real Gemini WFS authentication, retrieval of 134 lines and 77 points, rendering, properties, filtering, disconnect and reconnect, and rejected-password handling passed. Hosted WFS verification is complete.
- Real Gemini WMS retrieval and rendering with automatic layer selection were accepted.
- Export format labels and presentation passed. FOTO map editing, photo preview and tooltips were accepted. Validator to Rettinger passed.
- Tracking storage was confirmed unconfigured in Preview. Unauthorised keepalive requests and the dummy URL secret were rejected. The debug endpoint returned HTTP 404.

## Verification

Testing level **expanded**, limited to affected release, connection and FOTO workflows. The operator's completed full regression and main-function acceptance are the baseline.

**Passed**

- `node --test --test-concurrency=1 tests/appReleases.test.mjs tests/appInfoState.test.mjs tests/appInfoUiContract.test.mjs tests/geminiWorkflowUi.test.mjs tests/photoPositioning.test.mjs tests/positioningWorkflow.test.mjs tests/designTokensContract.test.mjs` — 63 passed.
- Plain `npm run build` — Next.js 16.4.5, Turbopack, with the full checkout's real installed `node_modules`. Served with `next start` on task-owned loopback ports 4319 and 4320. Browser suites ran serially on each server.
- `node --test --test-concurrency=1 tests/appInfoReleaseUi.test.mjs tests/photoDeliveryDefaultsUi.test.mjs tests/photoPositioningUi.test.mjs tests/photoWorkspaceEditUi.test.mjs tests/photoWorkspacePass1dUi.test.mjs tests/photoWorkspaceStacksUi.test.mjs` and focused reruns — 56 passed, two skipped, zero unresolved failures. Checked the six history entries, all eight 2.0.0 changes, announcement and reload, all five tabs, clicking and dragging in FOTO, stack and sibling identity, save/discard, automatic delivery defaults and edit-toolbar reachability.
- `node --test --test-name-pattern='Karttjenester preserves saved WFS' tests/shellAccessibilityUi.test.mjs` — one passed against the production build. Synthetic WFS and WMS authentication failures rendered the same computed error background, text and border colours. The test also checked laptop dialog reachability and a successful WMS retry. It made no live municipal service calls.
- AppInfo and FOTO editing toolbar geometry checked at 1280×720, 1366×768, 1920×1080, 2560×1440, 2560×1305, 2048×1050 and 1707×860 CSS pixels. Inspected local screenshots of both tiers of AppInfo, the FOTO edit bar and both Gemini error dialogs. Screenshots use synthetic data and were kept in the temporary directory outside Git.
- `npx --no-install eslint` on affected JS/MJS files exited 0. Three `MapInner.js` hook-dependency warnings also appeared when linting the exact `3812dc3` file. `git diff --check` passed.

**Failed attempts and resolution**

- The first AppInfo geometry assertion rejected subpixel layout rounding. The final test measures margin, overlap, horizontal overflow and remaining scroll distance with a one-pixel tolerance for layout rounding. It passed at all seven viewports.
- The real map click gave Chrome trusted activation. The next fixture navigation waited on the app's existing native beforeunload prompt and timed out. The test now uses the shared reload helper to require and accept the prompt between cases. All delivery-default cases passed on rerun.

**Skipped and outstanding**

- The optional real 148-photo and EXIF-orientation browser cases had no private fixtures configured. The full Node and browser regressions and unrelated shell cases were omitted as instructed.
- The latest candidate has no hosted Preview deployment from this session. The branch publishing path requires a commit and push, which were excluded. This workspace has no authenticated direct path to the existing Vercel project. Local production-browser verification is complete. Hosted visual approval and confirmation of the privacy document after merge remain outstanding.

## Preview acceptance checklist

1. Check the build identity and v2.0.0. Open Preview with a fresh profile and confirm Om. Use a separate profile with a 1.2.0 acknowledgement and confirm that Nytt appears once, stays dismissed after reload and includes the Gemini WFS highlight.
2. Open Versjonshistorikk and check that 2.0.0 is expanded, dated 7 December 2026, and followed by the five earlier releases. Scroll within two long tabs, switch with the mouse and keyboard, and confirm each position restores. Close and reopen Om appen and confirm the scroll positions reset.
3. In the WFS dialog, confirm the rejected-credentials message uses red error styling while guidance retains its existing appearance. In FOTO, check that the map-centre action is gone, drag a photo and move it with «Flytt med klikk». Check controls on a laptop and the 27-inch setup.
4. Open the privacy link from Om. After the authorised merge, confirm it shows the updated FOTO and Gemini data-flow sections and the README identifies v2.0.0 as production.

## Exact changed files

- `README.md`
- `docs/development.md`
- `docs/agent-reports/20261204-143816-v2-release-candidate-completion.md`
- `package.json`
- `package-lock.json`
- `src/app/page.js`
- `src/components/AppInfoModal.js`
- `src/components/MapInner.js`
- `src/components/gemini-wfs/GeminiConnectionModal.js`
- `src/components/photos/PhotoEditCommandBar.js`
- `src/components/photos/PhotoEditLayer.js`
- `src/data/appReleases.mjs`
- `tests/appInfoReleaseUi.test.mjs`
- `tests/appInfoState.test.mjs`
- `tests/appInfoUiContract.test.mjs`
- `tests/appReleases.test.mjs`
- `tests/helpers/photoWorkspace.mjs`
- `tests/photoDeliveryDefaultsUi.test.mjs`
- `tests/photoPositioningUi.test.mjs`
- `tests/photoWorkspaceEditUi.test.mjs`
- `tests/photoWorkspacePass1dUi.test.mjs`
- `tests/photoWorkspaceStacksUi.test.mjs`
- `tests/shellAccessibilityUi.test.mjs`

The checkout has 21 tracked modifications and two new task files. The six older unrelated untracked entries and the private security report were preserved. Nothing was staged, committed, pushed, merged or deployed.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
