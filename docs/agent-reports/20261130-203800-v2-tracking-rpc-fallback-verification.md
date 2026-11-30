# V2 tracking RPC fallback verification

2026-11-30 20:38 CET. **Passed.** The remaining production smoke assertion is verified on the existing Next.js production build from `705aed1` plus the stats tracing fix. The loopback PostgREST mock returned HTTP 500 with a JSON error object containing `code: "XX000"`, `message`, `details` and `hint`. One `increment_aggregate` RPC carried `upload_success`. The application logged its fixed failure diagnostic, returned HTTP 200 with `stored: true`, and wrote exactly one additional upload to the isolated `TRACKING_STORAGE_PATH` file. The total rose from 11 to 12. Existing fixture rows and the default JSON were preserved. [Prior completion report](20261130-200101-v2-stats-tracing-completion.md)

Ran only `node smoke-rpc-fallback.mjs` using the previous smoke harness's launcher and upload helper. The existing build ID was unchanged. Both loopback servers stopped. Logs are in `%TEMP%/gmi-v2-stats-trace-20261130-195835/` under `smoke-rpc-fallback.log` and `server-rpc-fallback.log`. No rebuild, repeated suite, or live Supabase probe ran.

Working-tree and staged diff checks and report link and whitespace checks passed. The existing stats route edit and untracked reports were preserved. This report is the only new repository file. Nothing was staged, committed or pushed.
