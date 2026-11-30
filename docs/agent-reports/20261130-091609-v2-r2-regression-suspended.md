# GMI Validator 2.0 R2 regression suspended

2026-11-30, Europe/Oslo. Baseline `feature/photo-workspace` at `1a2e8f0e12e5e62f7360897c35b679b2c54d3250`, clean at the start and at suspension. Full-regression level. Used a tracked snapshot and synthetic data on Windows build 26300 with Node 24.19.0, npm 11.17.0, Next.js 16.1.6 and Chrome 158.0.8127.88.

| Check | Result |
| --- | --- |
| Serial Node `node --test --test-concurrency=1 --test-reporter=tap --test-force-exit` on all 211 non-browser files | 2,325 passed, 8 failed, 14 opt-in private-data skips, 0 timeouts. |
| Fresh `npm.cmd run build` | Initial sandbox run could not fetch Roboto. Approved retry passed, with a Browserslist data age advisory. |
| Serial Chrome tests using the repository harness and loopback `next start` | 208 passed in 22 completed files. The active `gmiCheckboxSoftFocusUi` file was interrupted before it reported a result. The other 62 browser files, the separate AppInfo and proxy probe, hosted checks and private-corpus checks are **not run**. |
| `npm.cmd run lint` and `npx.cmd --no-install eslint . --format json --output-file <path>` | The npm script invokes the removed `next lint` command. Direct ESLint found 26 errors and 10 warnings. Each finding matched a direct audit at `ddcd26f`; the earlier baseline also had one unused suppression. |

All eight Node failures reproduced in an isolated retry. Six also reproduced at `8719c39`. Five expect the old Validator label `Pass` after the intentional `OK` change. One checks the statistics trigger's former inline z-index, now in CSS. All six passed at `ddcd26f`, before the styling change in `98dd723`. The other two passed at `8719c39` and expect a filename-only line-linked photo instead of the placement introduced by `578b573`. Updating those expectations should preserve coverage of per-occurrence choices and actual output.

The standalone Chrome harness timed out inside the sandbox after 15 seconds and passed on an approved retry. Completed browser coverage included the production shell, latest FOTO import and naming flows, delivery ZIP flows, session loss and synthetic Gemini fixtures. The passing browser counts cover their existing assertions. Preview separately confirmed the unresolved line-linked FOTO transfer restriction, now the priority fix.

The R2 runner and its started Chrome, Node and Next.js descendants were terminated on request. Temporary logs and the completed-file inventory remain under `%TEMP%/gmi-r2-20261130-090808/`, with `node.tap`, `eslint.json` and `full/results.json`. No release assessment was issued. This report is the sole R2 workspace change. No application, test, release metadata or Git publication changes were made in R2.
