# cross-spawn advisory remediation

2026-12-01 12:26 CET

Updated the single `cross-spawn` entry in `package-lock.json` from `7.0.6` to `7.1.0`, including its npm registry tarball URL and integrity hash. The maintainer lists `7.1.0` as the patched 7.x release for GHSA-ghv9-86vm-4v8m (CVE-2026-137199). Both existing dependency ranges accept `7.1.0`, and its own dependency ranges match `7.0.6`. The lockfile diff contains only the version, URL and integrity fields for `cross-spawn`. [Upstream advisory](https://github.com/moxystudio/node-cross-spawn/security/advisories/GHSA-ghv9-86vm-4v8m)

## Verification

Focused verification used an isolated copy of the tracked tree with the updated lockfile, Node.js `24.19.0` and npm `11.17.0`.

- **Passed** `npm ci --no-audit --fetch-retries=1` installed 477 packages. npm emitted an install-script policy warning for `unrs-resolver`.
- **Passed** `npm ls cross-spawn` showed one deduplicated `7.1.0` installation shared by `@react-three/drei` via `cross-env` and by `eslint`.
- **Passed** `npm audit --omit=dev --fetch-retries=1` reported zero vulnerabilities. A separate lockfile-only production audit gave the same result.
- **Passed** `npm run lint` reported zero errors and eight warnings in application source.
- **Passed** `npm run build` completed and generated all eight static pages. Browserslist warned about the age of its data.
- **Passed** `git diff --check`.
- **Failed** None of the requested checks after retries. Registry traffic needed sandbox escalation, and the sandboxed listing and lint needed the long Windows path for the temporary directory.
- **Skipped** Full regression per request. This dependency-only update has no manual acceptance gate.

The working tree started clean on `feature/photo-workspace` at `475da81e6374bdd70f1a9d46240369b2a7f9aabc`. The lockfile and this report are local working-tree changes.
