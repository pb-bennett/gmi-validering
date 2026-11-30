# GMI Validator V2 security remediation

2026-11-30 19:23 CET. Changes are on `feature/photo-workspace` at baseline `fd8dc094f59e5bcb9892cfb5debb2adaf9af29b9`. The candidate production dependency audit is clear and the health-route fixes passed local verification. Production deployment identity, scheduler configuration and historical credential exposure still require owner verification. [Release readiness audit](20261130-190714-v2-release-readiness-audit.md)

## Dependency changes

[Package manifest](../../package.json) and [lockfile](../../package-lock.json) keep the app at 1.2.0. The dependency changes stay within supported package lines and the existing transitive constraints. Temporary npm overrides selected minimum patched versions in an isolated directory. The final manifest has zero overrides and resolves through `npm ci`.

| Dependency | Baseline → candidate | Applicability and resolution |
| --- | --- | --- |
| Next.js | 16.1.6 → 16.4.5 | The app uses App Router and `next/image`. 16.4.1 fixes the October critical findings, and 16.4.5 is the first release that also covers the November findings in the 16.x line. The app has no Cache Components configuration, `use cache`, Server Action directives or Edge route declaration. The static SVG brand asset and default image options limit expected inputs. Hosted image handling and the deployed runtime still require verification. [Next.js advisories](https://github.com/vercel/next.js/security/advisories), [image optimization](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), [Cache Components](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr), [November image follow-up](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2) |
| React and React DOM | 19.2.1 → 19.2.9 | Kept the pair aligned within the existing React minor and verified Next peer compatibility. The RSC advisory names `react-server-dom-*`. Those npm packages have no separate lockfile entries here. Next ships its own compiled RSC runtime, so the framework upgrade covers that path. [React 19.2.9](https://github.com/react/react/releases/tag/v19.2.9), [React RSC advisory](https://github.com/advisories/GHSA-xqc2-xf4c-x3h3) |
| sharp | 0.34.5 → 0.35.5 | Next's optional optimizer dependency. 0.35.5 is the minimum covering the libvips, libheif and librsvg findings. The lock includes Linux and Windows binaries. The Windows runtime loaded sharp 0.35.5 with libvips 8.18.7. [sharp advisories](https://github.com/lovell/sharp/security/advisories) |
| PostCSS and source-map-js | PostCSS 8.4.31 nested and 8.5.6 root → 8.5.23 shared. source-map-js 1.2.1 → 1.2.2 | Next pins the patched PostCSS. CSS and map parsing occur in the build. Application routes do not accept stylesheet or source-map input. [PostCSS advisory](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp), [source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) |
| nanoid, baseline-browser-mapping | 3.3.11 → 3.3.18 and 2.9.11 → 2.11.0 | PostCSS generation and Next browser-target data. No app path supplies arbitrary generator sizes or browser-target queries from requests. [nanoid advisory](https://github.com/advisories/GHSA-2v37-7h3g-55p8), [browser mapping advisory](https://github.com/advisories/GHSA-w5vr-8v7q-w6rv) |
| Underscore | 1.13.7 → 1.13.8 | `sosijs` processes contractor-supplied SOSI locally in the browser. No server parser exposes the vulnerable recursive helpers to requests. [Underscore advisory](https://github.com/advisories/GHSA-qpx9-hpmf-5gmw) |
| ws | 8.19.0 → 8.21.0 | Transitive via Supabase Realtime. The app uses Supabase REST/RPC and has no Realtime channel callers. 8.21.0 covers both reported `ws` advisories. [ws advisories](https://github.com/websockets/ws/security/advisories) |
| fflate | three-stdlib copy 0.6.10 → 0.6.11. Direct copy stays at 0.8.3 | The patched releases cover the npm advisory in both lines. The app's direct usage creates ZIPs. Three.js 0.182.0 separately vendors fflate 0.8.2 in example loaders outside npm audit. The app uses Three core plus Drei `OrbitControls` and `Grid`. No application path feeds ZIPs or model archives to the affected example loaders. Retain this assessment if loading user-supplied 3D models is added. [fflate advisory](https://github.com/advisories/GHSA-px8p-9vwx-vf98), [Three.js issue](https://github.com/mrdoob/three.js/issues/34736) |

## Production branch assessment

The documented production branch is `main`. A read-only `git archive` of locally available `origin/main` at `45afd0f4cebfcea67d73dfb558f77ab848514a20` produced **nine production package findings** (one critical, six high, two moderate) in a fresh audit. It has the same vulnerable Next.js and sharp versions and identical pre-fix health-route code. It also resolves direct fflate 0.8.2, within the advisory range alongside the nested 0.6.10. The advisory count groups both copies. An approved patch to the production line is warranted if this SHA is deployed. Hosted exploitability and any historical exposure remain unverified. `git ls-remote` could not connect to GitHub and the Vercel deployment SHA was unavailable. No branch switch or ref update was used.

## Tracking health

[The route](../../src/app/api/track/health/route.js) keeps `GET /api/track/health` as a public status probe. Its Supabase read uses a HEAD query against `aggregates`. The response omits the provider row sample and returns fixed messages for configuration and failures. Every response is `no-store`. `?write=true` still performs the existing `increment_aggregate` health-test RPC after header authentication and a successful read. Both `Authorization: Bearer` and `x-keepalive-secret` remain supported. Requests with only a URL credential receive 401 before storage access. The [shared Supabase increment helper](../../src/lib/tracking/supabase.js) emits a fixed diagnostic on RPC failure.

No tracked app, automation, cron definition or Vercel config calls this route in the candidate or production snapshot. Historical repository reports identify an operator probe. An external scheduler or monitor could still exist. Other `/api/track` traffic and browser fetches using `keepalive: true` use a separate upload telemetry path.

### Manual Vercel and credential actions

1. Confirm production deployment SHA and scheduler ownership. Inspect Vercel Cron, monitoring and any external jobs for the health route. Move any URL credential to a server-side scheduler secret delivered as a supported header before rollout. Vercel Cron injects `CRON_SECRET` as a Bearer header. If native Cron is the caller, its injected value must match the independently configured server-only `TRACKING_KEEPALIVE_SECRET` in the target environment. Review any other routes using that Cron credential before changing it. An existing correct header-based caller needs no route-specific configuration change. [Vercel Cron documentation](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)
2. Review prior scheduler definitions, Vercel request and drain logs, proxy or monitor history, and relevant Gemini logs with redacted handling. Rotate `TRACKING_KEEPALIVE_SECRET` in the app and scheduler together if it was carried in a URL, retained in logs, or historical URL usage cannot be ruled out. Assess other credentials by actual exposure, including any `CRON_SECRET` that shares the same value. Review log retention and redact credential-bearing URLs and headers. No credential values or hosted logs were inspected here.
3. Confirm Vercel Node major, build command, runtime and Supabase environment scope. In an authorized environment, run a public probe, a rejected unauthenticated write and a scheduler-header write that returns `wrote: true`. Confirm the logs contain fixed diagnostics. Inspect the actual `/api/stats` function package before promotion. The local Turbopack trace included repository tests and docs because of the dynamic stats fallback path, and the hosted artifact was unavailable. Keep local-only state, credentials and logs outside deployment inputs. Confirm the allowed retention for the municipality lookup cache with the owner. [Prior privacy and security report](20261129-200654-v2-r1b-privacy-security-completion.md)

## Verification and remaining findings

Expanded regression level. Node 24.19.0 and npm 11.14.1. Candidate checks ran in an isolated `git archive` plus the changed files. Verbose logs are local at `%TEMP%/gmi-security-20261130-candidate/` and the production-branch audit is in `%TEMP%/gmi-security-20261130-main/`.

**Passed**

- `npm ci --no-audit --no-fund`, `npm ls` for the affected dependency tree, and the local sharp and React load checks passed.
- `npm audit --package-lock-only --omit=dev --json` exited 0 with zero production findings (baseline 9). `audit-prod.json` records the result.
- `node --test` passed 226 tests across 18 selected files, with zero failures or skips. Coverage includes [health auth and disclosure](../../tests/trackHealthRouteHardening.test.mjs), debug 404, tracking, stats, Testmodus, contact/WMS/WFS policies, SOSI, photo ZIP export and delivery. The focused health suite covers both authorized headers, fail-closed authentication, the Supabase RPC and provider error handling with synthetic responses. The production `next start` smoke test passed for public health, query credential rejection, Bearer admission and debug 404. The smoke server used the unconfigured storage path. The mocked Supabase checks cover the configured path.
- `npm run lint` exited 0 with eight warnings at the same locations as the baseline. `npx --no-install eslint` on the changed JS and MJS files passed with zero warnings. `npm run build` passed with default Turbopack and emitted the stale Browserslist data notice plus a tracing warning for dynamic filesystem access in `/api/stats`. `git diff --check` and report link checks passed.

**Nonzero audits and applicability**

- Baseline production audit exited 1 as expected for the nine findings. Candidate `npm audit --package-lock-only --json` exited 1 with ten remaining packages (seven high, two moderate, one low). Every matched lock entry is marked development-only. Build and lint can load these packages, so the assessment assumes reviewed source, build configuration, glob patterns, schemas and cache inputs. No app request path was found for those tooling inputs. `audit-all.json` contains the advisory links and exact affected nodes.

| Finding | Severity | Remaining applicability |
| --- | --- | --- |
| `@babel/core` 7.28.5 | Low | Source-map comment file reads during tooling transformations of input source. |
| `@humanfs/node` 0.16.7 | Moderate | Tooling filesystem copy of symlinked trees. |
| `ajv` 6.12.6 | Moderate | Tooling schema validation with `$data` and an adversarial regex. |
| `brace-expansion` 1.1.12 and 2.0.2 | High | Resource exhaustion from tooling glob patterns. |
| `browserslist` 4.28.1 | High | Custom browser stats and distinct browser queries at build time. |
| `flatted` 3.3.3 | High | Deserialization of tooling cache content. |
| `js-yaml` 4.1.1 | High | YAML parsing of tooling inputs with crafted merge keys or aliases. |
| `minimatch` 3.1.2 and 9.0.5 | High | Resource exhaustion from tooling glob matching. |
| `picomatch` 2.3.1 and 4.0.3 | High | Tooling glob parsing and matching with untrusted patterns. |
| `zod` 4.2.1 | High | Oversized collections supplied to development-tool validation. |

**Omitted**

- Full Node and browser regression, live Vercel or Supabase changes, and real-file acceptance. The other release gates remain open. The first isolated lockfile setup had a shell quoting failure. It was corrected once before verification. No application repair or retest was needed.
- The worktree contains the two package files, the route, the shared Supabase helper, the new test and this report. Existing reports were preserved. The index is clean and HEAD is still `fd8dc09`. Version 2.0.0 remains inactive. No commit, push, deployment, production configuration change or credential rotation took place.
