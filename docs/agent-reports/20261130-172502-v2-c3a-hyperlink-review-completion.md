# C3a FOTO hyperlink review blocker resolved

2026-11-30 17:25:02 CET. Branch `feature/photo-workspace`, HEAD `122c595329e0303ba25360c25bd78e41025060e7`. Standalone FOTO hyperlink review keeps the selected group and proposed recipient across unrelated dialog renders. [C3a blocker](20261130-164321-v2-c3a-regression-repair-blocker.md)

- [PhotoHyperlinkReviewDialog.js](../../src/components/photos/PhotoHyperlinkReviewDialog.js#L401) memoizes the standalone dataset by the retained source object. This keeps its dataset revision stable across unrelated renders. Source identity, loaded-layer dataset identity and effective-basis resolution still govern invalidation through the existing review key and liveness guards. Save, stale-basis and transaction checks were untouched.
- [photoHyperlinkReviewUi.test.mjs](../../tests/photoHyperlinkReviewUi.test.mjs#L128) confirms that the fixture uses a standalone FOTO source, then checks the selected group, proposed recipient and unresolved count after resizing to 1280×720 and 1366×768. All earlier assertions ran, including the move blockers, disabled save, close and Escape, and preservation of accepted state. Both screenshots show the same pending selection and recipient and a reachable footer.

## Verification

Expanded targeted verification, one repair and test cycle.

| Check | Result |
| --- | --- |
| `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on `photoHyperlinkReview`, `photoHyperlinkReviewSave`, `effectiveGmiProposal` and `gmiValidatorSelectionHandoff` | 53 passed, no failures or skips. Coverage includes stale save bases, replaced source identities and superseded effective revisions. |
| `npm.cmd run build -- --webpack` | Fresh isolated production build passed. Next emitted a stale Browserslist data advisory. |
| Serial production Chromium with `PHOTO_UI_URL` and the same Node flags | `photoHyperlinkReviewUi` 3/3, `photoHyperlinkReviewWritableUi` 8/8, `gmiValidatorSelectionHandoffUi` 12/12. No failures or skips. The loopback server was stopped. |
| `npx.cmd --no-install eslint` on both changed JS/MJS files, `git diff --check`, `git diff --cached --check` and report links | Passed. |

The full regression suites, real-file and hosted acceptance were outside this task. Local verbose logs and screenshots are in `%TEMP%/gmi-c3a-hyperlink-20261130-172328/`, including `node.tap`, `build.log`, `eslint.log`, `browser-results.json`, per-file browser TAP and `screenshots/hyperlink/foto-pairing-*.png`.

All seven earlier test repairs matched their starting SHA-256 hashes. Existing reports were preserved. This task changed the dialog, its browser suite and this report. Nothing was staged, committed, pushed or deployed.
