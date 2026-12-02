# Manual acceptance — Vercel Preview 46f43cb

Testing date: 2026-12-02. The operator reports testing the Vercel Preview deployment of commit `46f43cb` with real files. This report records the supplied outcomes; it does not independently reproduce the session. The [approved plan](20261201-155136-manual-acceptance-findings-04-08-09-plan.md) and [consolidated correctness audit](20261201-191711-consolidated-v2-correctness-audit.md) provide supporting context and earlier synthetic automated evidence.

## Operator-confirmed acceptance

- **01:** Direct saving of GML and Ikke delivery choices from hyperlink review works.
- **02:** Adjusted position and direction survive delivery-choice changes; appropriate warnings appear in FOTO, export control and the delivery report.
- **03:** Original and proposed GMI object associations display correctly.
- **04:** Individual and bulk Forkast, Angre, Gjør om, Avbryt and Escape passed.
- **05:** Export acknowledgements and consequence descriptions passed.
- **06:** Kun GMI export with relocated hyperlinks passed, including independent inspection of exported files.
- **08:** Automatic EXIF suggestions are replaced by GML when the GML source is added; explicit user choices remain protected.
- **09:** All three standalone GML scopes passed, including acknowledgement reset, scoped readiness checks, package contents and default reset on reopening.

All four delivery modes passed real-file testing. Delt levering retained Bredde 650; Samlet levering and Kun GMI exported Bredde 850. The operator confirmed that both coordinated delivery modes should be retained. No new functional blockers were identified in the tested workflows.

In a fresh application instance, final reimport of Samlet levering restored all four photographs, three GMI associations, one GML placement, adjusted coordinates and 45° direction. S_HYPERLINK passed and Bredde was 850.

## Independent inspection and limits

The operator reports that independent inspection of exported files confirmed hyperlink ownership, attachment membership, GML coordinates and direction, and inclusion or omission of field corrections. These are reported manual and file-inspection results, distinct from the earlier synthetic automated checks documented in the audit. No application tests or independent inspection were repeated for this report. These results do not establish full XSD certification or Gemini VA recipient compatibility.

Gemini VA testing limitation: No dedicated Gemini VA test environment is available. Acceptance testing is restricted to GMI Validator and independent inspection of exported files. Production database imports must not be used for testing.

## Findings for final styling and UX review

- **S01:** Increase application-wide typography, button and icon sizes. Readability is particularly difficult on 27-inch monitors at the same resolution as 32-inch monitors.
- **S02:** Review redundant wizard transition screens, particularly Koblinger after a source has already been accepted.
- **S03:** Use compact, centrally positioned, content-adaptive completion dialogs, with scrolling for longer results.
- **S04:** Improve communication of previously resolved hyperlink decisions and avoid presenting unchanged decisions as new changes.
- **S05:** Replace tiny Angre/Gjør om arrows with prominent labelled controls.
- **S06:** Review consistent, responsive wizard dimensions across wizards and active steps; increase available space alongside typography improvements. Pakke / Last ned must not unexpectedly become taller than preceding steps.

Also review Norwegian singular and plural wording, including «Alle 1 rettinger» and «1 plasseringer». These are review inputs, not approved implementation decisions.

## Remaining release sequence

1. Final legacy cleanup review.
2. Opus High styling and UX review incorporating these findings and existing styling audit reports.
3. Approved styling implementation and permanent design standards in AGENTS.md.
4. Documentation and information modal review.
5. Final regression and hosted configuration/security verification.
6. Authorized version 2.0 activation and production release.

Usage statistics implementation and comprehensive user documentation remain post-release projects. Hosted verification and final regression remain outstanding; the manual results above do not replace them.

## Report workflow and Git

Repository: `C:/GitHub/gmi-validering-test`; branch `feature/photo-workspace`; HEAD `46f43cbbad73c669b98be56f777a23e90f28fcf0`, matching the requested baseline. Initial status contained six untracked report entries, including one asset directory; these were preserved. This report is the only file created for this task. No application changes, tests, build, commit, push, deployment or Git ref changes were made. Relevant context was read using `Get-Content` and located with `rg`; repository identity and status were checked with `git rev-parse`, `git branch` and `git status --short`. Documentation verification: `git diff --check` and a check of the two report links. No deviations.
