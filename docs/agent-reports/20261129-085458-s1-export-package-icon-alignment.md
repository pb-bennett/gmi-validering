# S1 export package icon alignment

Verified `feature/photo-workspace` at `f85e571`. In «Eksporter leveranse» → «Pakke / Last ned», ZIP file rows now reserve a 12px disclosure slot plus the existing gap. This aligns the GMI, GML and `Attachments/` icons while preserving the 16px indentation per tree level. The ZIP root starts expanded and shows its file count. `Attachments/` remains independently expandable. The CSS rule applies to nested file rows, so the flat Kun GMI row keeps its existing layout.

- `src/components/delivery/deliveryWizard.css` adds the tree-scoped spacer.
- `tests/deliveryWizardUi.test.mjs` compares sibling icon positions in the existing ZIP tree check at both laptop sizes.

## Focused verification

- Passed: `node --test tests/deliveryWizard.test.mjs tests/deliveryPolish.test.mjs tests/deliveryPlan.test.mjs` (47 passed).
- Passed: `npm run build -- --webpack` in an isolated copy. The build reported the Browserslist database-age warning.
- Passed: `node --test --test-concurrency=1 tests/deliveryWizardUi.test.mjs` against the fresh loopback production server on port 3429 (17 passed). The suite covered all four modes, keyboard disclosure and exact ZIP inventory and attachment bytes. The server was stopped afterward.
- Passed: visual inspection of the combined ZIP at 1280×720 and 1366×768. The 1366×768 expanded view showed the focus ring on `Attachments/` and the next level of indentation. Screenshots are in `%TEMP%/gmi-s1-alignment-20261129-085207/screenshots/`.
- Passed: `npx --no-install eslint tests/deliveryWizardUi.test.mjs` and `git diff --check`. Git emitted line-ending warnings for four unrelated files with pre-existing working-tree changes.

No checks failed or were skipped in the targeted runs. Full regression was outside scope. Browser verification used synthetic fixtures on the local production build. Vercel Preview and real-delivery manual acceptance were outside this run.

The index remained empty. Existing working-tree changes and untracked reports were preserved. No staging, commit, push or deployment took place.
