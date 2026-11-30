# V2 stats tracing fix

2026-11-30 20:01 CET. Implemented on `feature/photo-workspace` at baseline `705aed1`. The stats route now reads the runtime storage override and the fixed default JSON separately. Only the override uses `turbopackIgnore`. Both reads share the existing parsing, filtering and error handling. Source selection and tracking writes retain their existing implementation. [Stats route](../../src/app/api/stats/route.js#L42) · [Tracing investigation](20261130-195507-v2-release-verification-stats-tracing.md)

## Build and trace

The isolated candidate reused the tracked baseline archive plus the route change. `npm.cmd ci --no-audit --no-fund` installed the locked dependencies, and the manifests were byte-identical to the baseline. Fresh default `npm.cmd run build` passed on Next.js 16.4.5 with Turbopack. The whole-project tracing warning cleared. The stale Browserslist advisory remained.

| `/api/stats` trace | Before | After |
| --- | ---: | ---: |
| Entries | 1,757 | 113 |
| Total traced bytes | 99,236,885 | 1,930,030 |
| Documentation entries | 862 | 0 |
| Test entries | 388 | 0 |
| Default aggregate JSON bytes | 859 | 859 |

The default JSON remained in the trace with identical bytes. The `/api/track` trace had identical paths and entry sizes. These are local trace measurements. The hosted Vercel function package and live Supabase remain unverified.

## Verification

- **Passed.** Expanded targeted regression used `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` with 12 stats, tracking and telemetry test files. TAP reported 86 passes, zero failures and zero skips. Repository-wide `npm.cmd run lint -- --format json --output-file ../eslint.json` checked 710 files with zero errors and eight warnings. Working-tree and staged `git diff --check` and report link and whitespace checks passed.
- **Passed smoke assertions.** Fresh `next start` servers on loopback read and wrote both local storage paths using synthetic data. The runtime override took precedence and produced empty stats when missing or malformed. The mock Supabase checks reached a successful stats response and tracking RPC, then verified a sanitized 503 from a failed stats read even with local data available. All three production server listeners stopped. The isolated synthetic default JSON was restored byte-for-byte.
- **Failed smoke assertion.** The first launch's tracking POST got 403 with the supplied Origin. The one permitted smoke retest used same-origin fetch metadata without an Origin header. It passed the checks above but exited nonzero on the final assertion for a failed tracking RPC falling back to disk. The mock returned HTTP 500 with JSON `null`. The installed PostgREST client parses that body into a null error and the writer treats it as success. Fallback after a provider-shaped RPC error remains unverified by the production smoke. No application repair or further retest ran.
- **Omitted.** Full Node and Chromium regression and hosted checks were outside this run. Before promotion, inspect the Vercel package for the default JSON and absence of unrelated files, and verify the Supabase-backed stats response in the target environment.

Local logs are under `%TEMP%/gmi-v2-stats-trace-20261130-195835/`, including `build.log`, `trace-comparison.log`, `targeted.tap`, `test-files.txt`, `eslint.json`, `smoke-attempt1.log`, `smoke.log` and the server logs. The tracked diff is limited to `src/app/api/stats/route.js`. Existing untracked reports were preserved. Nothing was staged, committed, pushed or deployed.
