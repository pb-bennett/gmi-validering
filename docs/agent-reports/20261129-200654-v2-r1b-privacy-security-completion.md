# GMI Validator 2.0 R1B privacy and security corrections

Completed 2026-11-29, Europe/Oslo, on `feature/photo-workspace` at `b574406`. Both R1 application findings were corrected and verified in a local production build. Hosted behavior and log retention still require Preview verification. [R1 verification report](20261129-194102-v2-r1-privacy-verification-completion.md)

## WMS addresses and diagnostics

The browser previously saved the entered address before enforcing proxy policy. The proxy validated a subset of query fields and forwarded the rest. A browser tile failure could emit the full request URL or raw network error.

- [Shared WMS validation](../../src/lib/wmsAddress.mjs) enforces the established HTTPS Gemini tenant and path profile on both sides of the proxy. It rejects user information, fragments, unsupported or duplicate query keys and mismatched operations. A plain service address and supported GetCapabilities links work, including case-insensitive query names and an explicit WMS version. Supported GetCapabilities format and update-sequence options stay on layer discovery. Leaflet uses the selected version and supplies per-tile GetMap parameters. The prior default remains 1.1.1.
- [WMS dialog](../../src/components/WmsLayerModal.js) checks the address before discovery or save, including when layers were entered manually. It presents a Norwegian error for unsupported addresses. Invalid previously saved addresses are withheld and removed on first read when browser storage permits. The user is prompted to enter the address again. Credentials still use the separate fields and existing Latin-1 Basic encoding. URL-carried authentication, custom query parameters and pasted links to individual GetMap images are rejected with guidance to use the service address.
- [WMS proxy policy](../../src/lib/wmsProxyPolicy.mjs) validates operation-specific parameter allowlists before DNS resolution. The [proxy route](../../src/app/api/wms-proxy/route.js) accepts a single outer URL parameter, retains its generic errors and response caching policy, and forwards only the validated request with the existing authentication header.
- The [tile layer](../../src/components/AuthenticatedWmsLayer.js) validates the complete request before using the proxy and reports a fixed tile failure message. The [map refresher](../../src/components/MapInner.js) no longer passes raw errors to the console. Platform logs and browser network inspection still have their own behavior.

## Store and Redux DevTools

The Zustand wrapper previously relied on automatic DevTools enablement and passed the full store to an installed extension when the middleware connected. The [store](../../src/lib/store.js) explicitly disables the integration in all builds. Persistence, subscriptions and action call sites retain their existing shape. Rehydration also excludes any legacy WMS configuration, even if a saved state contains it.

The production browser test installed a synthetic Redux DevTools stub before the app loaded. It recorded zero connections during startup, a synthetic survey import, and authenticated WMS setup and removal. The store test also exercised subscriptions and preference persistence with a stub present.

## Privacy wording and scope

[Privacy documentation](../privacy.md) now describes validated WMS storage, rejected address-carried authentication, general application error messages and the disabled Redux DevTools integration. The R1 disclosures for FOTO, WFS, Street View, statistics and external infrastructure remain in place. The uncommitted «Om appen» text, «Mye nytt!» hero and its R1 assertions were preserved. Active version 1.2.0, the prepared 2.0 history entry, Gemini WFS behavior and telemetry code are unchanged.

The municipality cache still keys successful lookups by rounded coordinates in the server process, with neither a time-to-live nor a size limit. The current documentation discloses this behavior. No cache change is needed to close the two findings in this task. Confirm the permitted retention with the release owner. If a bounded policy is required, add a time and size limit before release.

## Verification

**Passed**

- Expanded, affected-path `node --test` run passed 144 tests. The run covered `wmsProxyPolicy`, `mapBackgroundControl`, `geminiStoreLifecycle`, `testMode`, `photoLoadedGmiStore`, `gmiEditSessions`, `gmiEditWorkspace`, `wfsProxyPolicy`, `wfsConfiguredTransport`, `appInfoUiContract`, `appInfoState` and `appReleases` in `tests/*.test.mjs`. Added assertions in the WMS and map store suites.
- `npm run build` passed. The build emitted a Browserslist data age advisory.
- Scoped `npx --no-install eslint` on the changed JS and MJS files exited with no errors. Three existing hook dependency warnings in `MapInner.js` matched the baseline. The removed diagnostic line also removed its existing unused lint suppression.
- The targeted `Karttjenester preserves saved WFS setup and configured WMS management` test in [shellAccessibilityUi](../../tests/shellAccessibilityUi.test.mjs) passed against `next start` on a free loopback port. Mocked Gemini traffic demonstrated safe GetCapabilities and GetMap, no request or save for a rejected address, rejection of a previously saved unsafe address, fixed diagnostics, reachable controls at 1280×720 and 1366×768 and zero DevTools connections. The real local route independently returned the same fixed 400 response for unsupported inner and outer query parameters. The temporary runner was `%TEMP%/gmi-privacy-r1b-20261129/verify-wms-production.mjs`.
- `git diff --check` and relative documentation link checks passed.

**Failed or skipped**

- No final check failed. Full R2 regression, live Gemini service testing and hosted Vercel Preview verification were outside this run. Only synthetic addresses, credentials and survey data were used.

## Manual Vercel Preview checks

1. Use an approved nonproduction Gemini WMS endpoint and disposable test login. Confirm layer discovery and rendered tiles using the ordinary service address and, where applicable, its GetCapabilities link. Check legacy address restoration, removal, and rejection of an unsupported address.
2. Repeat the Redux DevTools stub check in the Preview build while importing synthetic survey data and configuring WMS. Confirm zero store connections.
3. Confirm Vercel and the upstream provider's actual logging and redaction settings. Review any earlier use of address-carried credentials separately. The application changes do not establish what earlier deployments or the provider recorded.

The R1 worktree edits and all existing untracked investigation reports were preserved. Nothing was staged, committed, pushed, reset, restored or stashed.
