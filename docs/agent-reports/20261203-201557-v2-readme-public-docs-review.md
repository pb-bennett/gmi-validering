# GMI Validator 2.0: README and public-facing documentation review

Completed 2026-12-03, Europe/Oslo. Repository `C:/GitHub/gmi-validering-test`, branch `feature/photo-workspace`, HEAD `dad201e` (unchanged). Documentation-only. Authoritative basis: the current implementation, the [AppInfo final review](20261203-191830-v2-appinfo-release-introduction-final-review.md) and its [corrections completion](20261203-193602-v2-appinfo-release-introduction-corrections-completion.md). No subagents. Nothing staged, committed or pushed. 2.0 was not activated.

## Changed files

- `README.md`
- `docs/development.md`
- `SECURITY.md`
- `src/features/user-tracking/KOMMUNE-LOOKUP.md`
- `docs/agent-reports/20261203-201557-v2-readme-public-docs-review.md` (this report, new)

## A. Findings and documentation changes

### Findings (observed, before edits)

| # | Document | Finding |
|---|---|---|
| R1 | README | Described 1.2.0 only. FOTO, Rettinger, delivery export, Gemini WFS and the LOK/TOP review were missing. The intro was «lese, kontrollere og utforske». |
| R2 | README | «bruke Standards, se aggregert Stats og dele visningen». These are not UI labels: the UI uses «Krav til selvfall», «Bruksstatistikk» and «Del app». «Del app» shares the page address, not the loaded data. |
| R3 | README | There was no recipient-compatibility statement, although the app now writes delivery files. |
| R4 | README | Privacy summary: the statistics area was given as «kommune, eller et grovere/ukjent område». The code counts by kommune or unknown only (`trackingHandler.mjs`, `aggregates.js:52-53`). Photos, GML, EXIF metadata in attachments, the Gemini proxies and «no persistence between sessions» were missing. |
| R5 | README | Independence said «Gemini-produktets eier». AppInfo names Invera. |
| R6 | README, development.md | Test command `node --test "tests/*.test.mjs"` is parallel. AGENTS.md specifies the serial form. The browser-harness prerequisites (`PHOTO_UI_URL`, `CHROME_PATH`) were undocumented. |
| R7 | development.md | Overview, structure and services described 1.2.0. `gmi-edit`, `photos`, `delivery`, `gemini-wfs` and `/api/gemini-wfs` were missing. The statistics area was given as «kommune, fylke, land eller ukjent», which is inaccurate. |
| R8 | KOMMUNE-LOOKUP.md | It claimed a Vercel geo-header fallback. `location.js` has that code, but the track route does not use it (`route.js` → `trackingHandler.mjs` → `kommuneLookup.js` → null → unknown area). The EPSG list omitted 4326 (`kommuneLookup.js:7`). |
| R9 | SECURITY.md | Accurate. The focus list omitted photo and GML parsing and Gemini credential forwarding. |
| R10 | docs/privacy.md | Accurate against the R1/R1B verification and the AppInfo text. No change. |
| R11 | LICENSE | MIT, «Copyright (c) 2025 Paul Bennett». It is consistent with the README link. No change: whether to update the year is the author's choice. |
| R12 | Screenshots/images | The README has no screenshots. `public/brand/images/appinfo/validator-v2.png` (1.5 MB) is no longer referenced by any source file after the 1.2.0 article was removed. It is a housekeeping item (H4), and was not removed. |

### Changes

- **README.md** (Norwegian, same structure and tone):
  - The intro adds correcting and delivery preparation, and names the intended users, including caseworkers and contractors (matching AppInfo «Hvem er du?»).
  - The capability list is grouped by module with the actual UI names: Høydekontroll, Profilanalyse, Validator, Rettinger, FOTO, Leveranse with the four mode names, Karttjenester, «Del app» and statistics.
  - «Formater og begrensninger» is now a table: GMI, SOSI, KOF, images (preview JPEG/PNG/WebP) and GML. GML import is limited to «Skråfoto i Terrain-formatet fra 2019». The three export formats use the exact picker labels.
  - Key limits are listed: Validator covers selected rules; originals are unchanged and revised GMI is verified; GMI photos follow their object; work is not saved between sessions.
  - New «Mottakersystemer» paragraph. It follows the D6 wording and adds «heller ikke Gemini VA». It makes no certification or compatibility claim.
  - The «Slik bruker du» steps are updated for the v2 workflow. One line notes that fuller documentation is planned after 2.0.
  - Privacy summary aligned with `docs/privacy.md` and AppInfo. It adds a disclaimer that the text describes the intended data flow and is no guarantee about platform or provider logging.
  - **Status:** v1.2.0 remains the production version, and 2.0 is described as being finalised and not yet published (activation-dependent, see below).
  - Serial test command and a pointer to the browser-harness documentation.
  - Independence names Invera, as AppInfo does.
- **docs/development.md:**
  - The overview names Validator, Rettinger, FOTO, delivery export and the Gemini proxies, plus the source-preserving export rule with a pointer to AGENTS.md.
  - Serial test command, plus browser-test prerequisites and the private-corpus skip rule.
  - Structure entries added for `gmi-edit`, `photos`, `delivery` and `gemini-wfs`, plus fixtures and helpers.
  - Statistics area corrected.
  - `/api/wms-proxy` named. New `/api/gemini-wfs` paragraph with the provisional sentence «Hosted verifisering mot Gemini WFS er ikke fullført for versjon 2.0.»
- **SECURITY.md:** the focus list now covers GML and image parsing, Gemini credential forwarding, and exported files that differ from the original outside the intended changes.
- **KOMMUNE-LOOKUP.md:**
  - The geo-header fallback claim is replaced by the actual behaviour: in-memory cache, otherwise unknown area, and Vercel geo headers are not used.
  - EPSG 4326 added.
  - The stale troubleshooting reference to geo headers removed.

The README deliberately does not include a full workflow manual, screenshots, icon references or per-format requirements. Those belong to the post-release documentation project.

### Gemini WFS provisional wording (hosted verification pending)

The README uses the softer D5 form: «koble til Gemini WFS og hente eksisterende VA-data som referanse i kartet». It does not suggest that every Gemini setup works. The following statements depend on the outcome of hosted WFS verification:

1. README, «Karttjenester» bullet and «Status» (WFS listed among 2.0 features).
2. README, privacy bullet on Gemini WFS/WMS proxying (data flow only, no capability claim).
3. development.md, «Hosted verifisering mot Gemini WFS er ikke fullført for versjon 2.0.» Remove this sentence once verification passes. If verification fails, keep it and also qualify the README bullet.
4. Outside this task: AppInfo «Nytt» Gemini paragraph and the 2.0 draft item 6 (D5 in the AppInfo review).

## Outstanding release-dependent updates (must accompany 2.0 activation)

1. **README «Status»:** replace with «GMI Validator **v2.0.0** er gjeldende produksjonsversjon.» Remove the «under ferdigstilling» sentence.
2. **README «Slik bruker du løsningen»:** the line «En mer fullstendig brukerdokumentasjon er planlagt etter lanseringen av versjon 2.0.» can stay at activation. Update or remove it when the documentation project ships.
3. **WFS-dependent statements** listed above, according to the verification result.
4. **`docs/privacy.md` link from AppInfo (D8):** optional. Possible only once the 2.0 `docs/privacy.md` is on `main`, that is, after the merge.
5. **Activation itself (D10, out of scope here):** `package.json` and lock version, `DRAFT_APP_RELEASE_2_0` promotion with `releasedOn` and `announce`, and the release checklist in `docs/development.md` «Release og utrulling». That checklist already requires matching public text, npm version and catalogue.
6. **SECURITY.md** needs no change at activation. A version-support statement is not used by the project.
7. Merge order: `main` still carries the 1.2.0 README. This branch's README reaches the public repository only on merge, so the README should merge together with activation, not earlier.

## B. Post-release housekeeping recommendations (inventory only, nothing changed)

Measured at `dad201e`: 1,828 tracked files, a tracked tree of about 134 MB and a `.git` of 158 MB (40 MB packed plus 106 MB loose, 534 prune-packable objects).

| # | Area | Observation | Recommendation for a separate task |
|---|---|---|---|
| H1 | Agent-report screenshots | 937 tracked files under `docs/agent-reports/`, **121.6 MB**. Of these, 606 PNGs are about 117 MB (91 % of the tracked tree). There are 18 screenshot folders plus `assets/` with 336 files. Individual 2560×1440 captures are about 1 MB each | Decide on a retention policy. Options: keep only accepted-reference screenshots, move the rest to release assets or external storage, or downscale. Stop committing full-resolution tier captures by default. Rewriting history to recover space needs explicit authorisation |
| H2 | Agent reports | 324 tracked reports (Sept 41, Oct 43, Nov 217, Dec 23). About 61 are plans, investigations, audits or reviews; 73 are completion reports. `docs/archive/agent-reports/` holds 88 older files. Six reports are untracked and preserved | After release, archive superseded plans and investigations into `docs/archive/`, with an index of the decision-bearing reports (styling policy, Data Table interaction, wizard contract, privacy R1/R1B, AppInfo). Decide whether the six untracked reports should be committed |
| H3 | Completed planning documents | Many November plans are fully implemented by later completion reports | Mark them «superseded» or archive them; AGENTS.md already tells agents to check follow-up reports |
| H4 | Unreferenced asset | `public/brand/images/appinfo/validator-v2.png` (1.5 MB) is referenced only by historical reports. It is served publicly as a static file | Remove it in a cleanup task, or keep it deliberately as a historical asset |
| H5 | Tracked runtime data | `data/usage/aggregates.json` (local statistics fallback) is tracked and contains aggregate counts | Decide whether the fallback file should be a tracked seed or ignored (`data/usage/*.json`). It contains no file content, but it is operational data |
| H6 | Unused code noted while checking docs | `src/lib/tracking/location.js` still contains a Vercel geo-header resolver that the track route does not use | Remove it or document its intent in a code task |
| H7 | Root and `docs/` organisation | Root is tidy (configs, README, SECURITY, AGENTS, LICENSE). `docs/icon-review.html` (62 KB, 2026-09-23) is a one-off review artefact | Move it to `docs/archive/` |
| H8 | gitignore | Covers `.next`, `node_modules`, `.env*` with `!.env.example`, `.vercel`, `REF_FILES/`, `/local-research/` and `*.bak`. `.claude/` is covered only by a user-level exclude, not the repository | Consider adding `.claude/` (local agent state) and a screenshot scratch pattern to `.gitignore`. No generated files were found tracked apart from H5 |
| H9 | Scripts and fixtures | No orphan npm scripts (dev, build, start, lint). `tests/fixtures` (gemini-wfs, gmi-edit, gmi-v32, photo-export-gemini) are synthetic with READMEs and manifests. The `gmi-v32` manifest describes a future oracle that is not asserted | Review in a test-maintenance task whether the `gmi-v32` oracle should be asserted or documented as frozen. Do not regenerate byte-exact fixtures |
| H10 | Local branches | `feature/styling-overhaul-integrated` (behind its remote by 10) and `release/v1.2.0` (behind by 1) | Delete after release once the operator confirms they are merged or obsolete |
| H11 | Remote branches | 51 remote branches. 43 are merged into `origin/main`. Unmerged: `audit/full-repository-review-20260731`, `feature/physical-point-footprints`, `planning/usage-statistics`, `test/photo-workspace`, `test/validator-v2-v32-ui`, `work/start-ffcb8d3-20260114` and the active `feature/photo-workspace` (228 commits ahead of `origin/main`) | After the 2.0 merge, prune merged remote branches and review the six unmerged ones (`planning/usage-statistics` is needed for the next project) |
| H12 | History size | Historical blobs include two «innmålingsinstruks» PDFs (4.3 MB and 3.1 MB) no longer in the tree | Only relevant if a history rewrite is ever authorised. Not recommended solely for size |

## C. Verification

Testing level: **focused** (documentation only). No application build or regression run. No technical dependency was found: no test pins README, SECURITY, development or KOMMUNE-LOOKUP text.

**Passed**

- Factual checks against the source, all matching the new text:
  - Delivery modes and GML scopes (`deliveryWizard.mjs:12-22`) and export format titles (`photoExportRules.mjs:9-11`).
  - Accepted inputs (`FileUpload.js:496`, `.txt` sniffed), GML import message, image preview types (`imagePreview.mjs`) and EXIF fields (`exifGps.mjs:7`).
  - UI labels «Høydekontroll», «Profilanalyse», «Del app» and «Bruksstatistikk», and that «Del app» shares `window.location.href`.
  - Statistics fallback (`trackingHandler.mjs`, `kommuneLookup.js`, `aggregates.js`), environment variables (`.env.example`, `process.env` usages) and Node ≥ 20.9.0 (Next 16.4.5 `engines`).
  - Browser harness variables (`chromeHarness.mjs:7`, `PHOTO_UI_URL` skip guards) and the AppInfo D6/D7 wording.
- Internal links in README, SECURITY, development and privacy all resolve: `docs/privacy.md`, `docs/development.md`, `SECURITY.md` and `LICENSE`. Every backticked repository path exists. The external links (gmi-validator.no, GitHub repository and issues) are unchanged and were not fetched.
- `git diff --check`: clean. The only warning is the expected `LF will be replaced by CRLF` for README.md. The index stays LF.

**Skipped:** application build, Node and browser suites (not needed for text-only changes); external link fetches; rendering on GitHub.

**Unverified assumptions:** the hosted Gemini WFS status (no sign-off found after the readiness audit); whether the 2025 licence year is intentional.

## Git status

Branch `feature/photo-workspace`, HEAD `dad201e`. Four tracked files are modified (listed above), and this report is new and untracked. The six older untracked entries are preserved. No staging, commits, pushes, branch changes, deletions, moves or dependency changes.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.
