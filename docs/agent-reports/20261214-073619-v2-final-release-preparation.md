# GMI Validator 2.0 final release preparation

Release date: 14 December 2026. Branch `feature/photo-workspace`, baseline `1ca50ab`, clean working tree at start.

## Changes and consistency

- `src/data/appReleases.mjs` sets the v2.0.0 release date to `2026-12-14`.
- `tests/appReleases.test.mjs` asserts the ISO date. `tests/appInfoReleaseUi.test.mjs` expects «14. desember 2026» in the version history.
- The release catalogue, npm metadata, lockfile and release-ready README agree on v2.0.0. AppInfo uses the catalogue for the displayed version and date. The README and development guide point to the local privacy document, and AppInfo points to its GitHub `main` path.

## Owner acceptance on Vercel Preview `1ca50ab`

- **M04.** The owner visually approved all five AppInfo tabs, confirmed that previous version history was retained and opened the privacy documentation link on GitHub.
- **M05.** Using the original municipal delivery, the owner cleared Bredde on one ANB object individually and then on the two remaining populated objects in a mass edit. The mass edit required no manual inclusion and skipped the already-empty object. The changes appeared in the working copy and change history.
- **M06.** C64 was accepted for an SJK water pipe in a real municipal delivery. The owner verified the supplementary C-class table and technical source in «Regel».
- Existing automated undo/redo and export-integrity checks passed according to the supplied acceptance record.

## Infrastructure review and release follow-through

The supplied 13 December review recorded Preview `1ca50ab` as Ready and v1.2.0 as the production version. Production domains and environment assignments were verified, the emergency rollback deployment was identified, and the scheduled database keepalive returned HTTP 200 OK.

The README's v2.0.0 production statement applies at rollout. Vercel will build the final commit during the separate publication workflow. Statistics improvements and the outstanding privacy and consent assessment are deferred by the owner to a separate project. The published privacy document describes technical data flow.

## Verification and Git status

Testing level **focused**.

- **Passed.** `node --test --test-concurrency=1 tests/appReleases.test.mjs tests/appInfoUiContract.test.mjs tests/appInfoState.test.mjs tests/buildInfo.test.mjs tests/appInfoReleaseUi.test.mjs` reported 31 passed, 0 failed and 1 skipped. A local content and link-target check passed.
- **Passed.** `npx.cmd --no-install eslint src/data/appReleases.mjs tests/appReleases.test.mjs tests/appInfoReleaseUi.test.mjs` and `git diff --check` exited successfully.
- **Skipped.** The AppInfo browser case requires a running app via `PHOTO_UI_URL`. The production build and full regression suite were omitted for this release preparation. The rendered date remains unverified on the final build.

The three edited files and this report are left unstaged for review. No Git publication or deployment actions were taken.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
