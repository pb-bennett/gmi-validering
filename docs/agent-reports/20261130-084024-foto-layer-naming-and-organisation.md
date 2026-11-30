# FOTO layer naming and organisation

Implemented on `feature/photo-workspace` from `578b573`. Verification used synthetic files.

## Architecture and implementation

The survey store owns survey layers and their front-to-back order. Layer Highlight controls can move survey layers in that order, which also drives map rendering. FOTO collections live in the separate, in-memory photo session, which publishes them newest first. The sidebar already combined both stores through `getWorkspaceLayerEntries`.

The loaded-GMI source registry captures the original file and issues a binding containing the survey layer ID, input identity, revision and original filename. Both the GMI card entry and the general import wizard's loaded-GMI selection use this binding. Choosing a GMI file directly from disk in the FOTO wizard supplies positioning evidence without an internal survey layer ID. The survey store exposes `updateLayer` for a display-name update, and the current sidebar has no GMI rename control. The source-rename check uses the store action.

- `src/lib/photos/photoSession.mjs` gives new collections a display name and optional `sourceGmiLayerId` from the selected binding inside the existing import commit. The session rename trims the new label, rejects empty values and publishes a name-only change.
- `src/lib/layerPresentation.mjs` places each associated collection after its live GMI entry. `src/components/LayerManager.js` passes that relationship to the card without modifying either store's order.
- `src/components/photos/PhotoLayerCard.js` adds a compact indentation cue and a keyboard-accessible rename action. The native dialog uses the shared focus lifecycle and the card's existing label tooltip exposes the full name.
- `tests/photoLoadedGmiStore.test.mjs`, `tests/photoImportComplete.test.mjs` and `tests/photoLayerNamingUi.test.mjs` cover collection metadata, real store actions and the production import and rename path.

## Naming and ordering rules

- A collection created from a loaded GMI layer starts as «Bilder – <filename stem>». The import removes the final `.gmi` extension case-insensitively and keeps spaces, underscores and the rest of the stem. Independent imports start as «Bilder».
- Automatic names use the first available exact label, adding `(2)`, `(3)` and so on across FOTO layers when needed. Users can enter any non-blank display name. A name assigned at creation or by the user remains in place through subsequent appends, positioning changes and survey renames.
- The sidebar follows the survey store's current order. Each GMI is followed by its FOTO collections, newest first. Independent collections, including those whose original GMI was removed, stay at the top in their existing newest-first order and retain their names, photos and accepted positions.
- The recorded origin identifies the exact survey layer selected at creation. Later positioning evidence and automatic source rebinding continue through the existing workflows. Selecting the same filename in another survey layer or reloading the GMI under a new ID leaves the recorded origin with the original layer.
- Display naming and sidebar order operate on collection metadata. Photo filenames, GMI references, map paint order, positioning, delivery choices and export paths continue through their existing code paths.

## Verification

Testing level 2, expanded, for shared sidebar presentation and import integration.

**Passed**

- 116 Node checks with no skips. Ran `node --test --test-concurrency=1` on the following files under `tests/`:

  ```text
  layerPresentation.test.mjs layerOrder.test.mjs photoLoadedGmiStore.test.mjs
  photoLoadedGmi.test.mjs photoGmiSourceRebinding.test.mjs photoImportLayers.test.mjs
  photoImportComplete.test.mjs photoEditCommit.test.mjs photoResetIntegration.test.mjs
  photoExportPackage.test.mjs photoHyperlinkTransferIntegration.test.mjs
  wizardTransactionContract.test.mjs photoMapInteractionSlice2.test.mjs sessionLoss.test.mjs
  ```

- Scoped ESLint with `npx.cmd --no-install eslint` on all seven changed JS and MJS files. `git diff --check` passed.
- `npm.cmd run build` passed using Next.js 16.1.6. The build reported an outdated Browserslist data advisory.
- Four Chrome checks passed with `PHOTO_UI_URL` pointing to the fresh production server. Ran `node --test --test-concurrency=1 tests/photoLayerNamingUi.test.mjs tests/photoRemovalConfirmationUi.test.mjs tests/photoVisibilityToggleUi.test.mjs`. Inspected sidebar and dialog screenshots at 1280×720 and 1366×768. The checks covered the full filename title, adjacent cards, visible keyboard focus, modal bounds, Escape and focus return, blank-name rejection, name persistence when reopening FOTO, visibility and removal.

**Earlier attempts**. PowerShell blocked the `npm.ps1` shim, so verification used `npm.cmd`. Sandboxed Chrome and Edge timed out while enabling the renderer debugger. The existing Chrome harness ran with approved execution outside the command sandbox. Two test-harness issues surfaced and were corrected before the passing run, namely missing native key event fields and a workspace heading selector.

**Omitted**. Full Node and browser regressions remain scheduled for R2. The real project and hosted Vercel Preview were outside local verification. FOTO names and associations use the existing session lifetime.

## Vercel Preview acceptance

1. Open a Preview built from the reviewed change in Testmodus. At both 1280×720 and 1366×768, load four synthetic GMI files with distinct references, including one with a long filename and two with the same filename.
2. Use «Koble bilder til GMI-laget» on each GMI card to create its collection. Create a second collection for one GMI and import an independent GML or EXIF collection via «Legg til bilder». Confirm the generated labels and suffixes, the full truncated label on hover, newest-first collection order under each source and the independent card at the top.
3. Use the layer highlight controls to move a GMI layer and confirm its FOTO cards follow in the sidebar. Tab through layer controls, rename with «Endre navn», try an empty name, cancel with Escape and save a custom name. Toggle visibility and reopen FOTO.
4. Append a photo to the renamed collection and verify the custom name and existing photos remain. Remove its GMI layer and confirm the collection remains accessible among the independent FOTO layers. For a synthetic placed photo, verify the delivery choice and exported attachment filename still match the accepted photo and delivery settings.

The worktree was clean at the start. The implementation, tests and this report are local working-tree changes. No Git publication or deployment was performed.
