import { createLayerWithoutPlacement, waitForThumbnails } from './helpers/photoImportWizard.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gpsPng } from './helpers/photoGpsFixtures.mjs';
import { gmiFile } from './helpers/gmiPhotoFixtures.mjs';
import { sourceWizard, clickSourceControl as click, setPhotoFiles, openPhotoSources, closePhotoSources, stagePhotoSource, includePhotoSource, savePhotoSource } from './helpers/photoSourceWorkflow.mjs';
import { KEYS, arrowOf, commandBar, dragSelectedMarker, editArrow, editTarget, enterEditMode, pressKey, saveEdits } from './helpers/photoWorkspace.mjs';

const app = process.env.PHOTO_UI_URL;
const inspector = 'document.querySelector(".photo-workspace-inspector")';
const fact = (term) => `Array.from(${inspector}.querySelectorAll('section[aria-label=Plassering] dt')).find((e) => e.textContent === ${JSON.stringify(term)})?.nextElementSibling.textContent.trim()`;
const markers = 'document.querySelectorAll(".photo-camera-marker").length';

test('GMI point placements: two checkpoints, shared image/resource, exact object provenance, independent manual/direction, recheck and removal',
  { skip: !chromePath || !app, timeout: 180000 }, async () => {
    const root = path.resolve(tmpdir()), directory = await mkdtemp(path.join(root, 'gmi-placements-ui-'));
    const browser = await openTestChrome();
    const names = ['a.png', 'b.png', 'line.png'], files = names.map((name) => path.join(directory, name));
    const sourceFile = path.join(directory, 'points-and-lines.gmi');
    const guids = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
    await Promise.all(files.map((file) => writeFile(file, gpsPng())));
    await writeFile(sourceFile, Buffer.from(await gmiFile([
      { guid: guids[0], label: 'Kum A', tema: 'KUM', type: 'DFOT', hyperlink: 'h:1(link:"a.png") ', xyz: '581930 6566000 1' },
      { guid: guids[1], label: 'Kum B', tema: 'KUM', type: 'DOVG', hyperlink: 'h:1(link:"a.png") ', xyz: '582030 6566100 1' },
      { label: 'Single', hyperlink: 'h:1(link:"b.png") ' },
      { scope: 'line', label: 'Line', hyperlink: 'h:1(link:"a.png") h:2(link:"line.png") ' },
    ]).arrayBuffer()));
    const select = async (id) => {
      await browser.evaluate(`document.querySelector('.photo-workspace-list li[data-photo-id="${id}"] button').click()`);
      await browser.waitFor(`document.querySelector('.photo-workspace-list li[data-photo-id="${id}"] button').getAttribute('aria-pressed')==='true'`);
    };
    const positionText = () => browser.evaluate(fact('Koordinater'));
    const occurrenceContext = () => browser.evaluate(`${inspector}.querySelector('.photo-occurrence-switcher [aria-pressed=true]').innerText`);
    const removeOccurrence = async (id) => {
      await click(browser, 'Fjern bilder fra laget', 'document');
      await browser.waitFor('document.querySelector(".photo-removal-bar")');
      await browser.evaluate(`document.querySelector('.photo-workspace-list li[data-photo-id="${id}"] input').click()`);
      await browser.evaluate(`document.querySelector('.photo-removal-primary').click()`);
      await click(browser, 'Fjern fra lag', 'document.querySelector(".photo-remove-confirmation")');
      await browser.waitFor('!document.querySelector(".photo-removal-bar")');
    };
    const imageUrl = () => browser.evaluate('document.querySelector(".photo-collection-original img").src');
    const openProvenance = async () => browser.evaluate(`${inspector}.querySelectorAll('details').forEach(item=>item.open=true)`);
    try {
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.clear();
        window.__assetUrls = new Set(); window.__originalCreated = 0;
        const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
        URL.createObjectURL = value => { const url=create(value); if(value instanceof File){window.__assetUrls.add(url);window.__originalCreated++;} return url; };
        URL.revokeObjectURL = url => { window.__assetUrls.delete(url); revoke(url); };` });
      await browser.send('Page.navigate', { url: app + '?testmodus=1' });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
      await browser.evaluate('document.querySelector(`button[aria-label="Lukk Om appen"]`).click()');
      await click(browser, 'Bilder', 'document');
      await setPhotoFiles(browser, 'input[aria-label="Velg bildefiler"]', files);
      await waitForThumbnails(browser);
      await createLayerWithoutPlacement(browser);

      await click(browser, 'Kilder og koblinger', 'document');
      await browser.waitFor(`Array.from(document.querySelectorAll('.photo-sources-info[open] dl > div')).find((e) => e.querySelector('dt').textContent === 'Bilder med EXIF GPS')?.querySelector('dd').textContent === '3'`);
      await click(browser, 'Lukk', 'document.querySelector(".photo-sources-info")');
      assert.equal(await browser.evaluate(markers), 0);
      await stagePhotoSource(browser, sourceFile, 'gmi');
      assert(await browser.evaluate(`${sourceWizard}.innerText.includes('Gjentas')`));
      await closePhotoSources(browser);
      assert.equal(await browser.evaluate('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length'), 3);
      await openPhotoSources(browser);
      await click(browser, 'Neste');
      assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('.photo-positioning-selection strong').innerText`), '3 valgt');
      await stagePhotoSource(browser, sourceFile, 'gmi');
      // B: the GMI source and its new occurrences are staged; Plassering offers all five draft placements.
      await includePhotoSource(browser, 'gmi');
      assert.equal(await browser.evaluate(markers), 0);
      assert.equal(await browser.evaluate('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length'), 3, 'no occurrence is added before Lagre endringer');
      await browser.waitFor(`${sourceWizard}.querySelector('section[aria-label="Kontroller posisjoner"]')`);
      assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('.photo-positioning-selection strong').innerText`), '5 valgt');
      assert(!await browser.evaluate(`${sourceWizard}.innerText.includes('Foreslå GML for viste')`));
      const rows = await browser.evaluate(`Array.from(${sourceWizard}.querySelectorAll('li[data-photo-id]')).map(row=>({id:row.dataset.photoId,filename:row.querySelector('strong').innerText,options:Array.from(row.querySelector('select').options).map(option=>option.text)}))`);
      const repeated = rows.filter((row) => row.filename === 'a.png' && row.options.includes('GMI – objektposisjon'));
      assert.equal(rows.filter((row) => row.filename === 'a.png').length, 3);
      assert.equal(repeated.length, 2);
      for (const row of repeated) { assert(row.options.includes('GMI – objektposisjon')); assert(row.options.includes('EXIF GPS')); }
      assert(rows.find((row) => row.filename === 'line.png').options.includes('GMI – ledningsmidtpunkt (anslått)'));
      assert(await browser.evaluate(`${sourceWizard}.innerText.includes('Flere plasseringer')`));
      assert(await browser.evaluate(`${sourceWizard}.innerText.includes('Kum A') && ${sourceWizard}.innerText.includes('Kum B')`));
      assert(await browser.evaluate(`Array.from(${sourceWizard}.querySelectorAll('li[data-photo-id]')).filter(row=>row.querySelector('select').selectedOptions[0].text==='GMI – objektposisjon').length===3`));
      await click(browser, 'Oppdater kontrollen');
      assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('.photo-positioning-selection strong').innerText`), '5 valgt');
      for (const [width, height] of [[1366, 768], [1024, 620]]) {
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        assert(await browser.evaluate(`(() => {const content=${sourceWizard}.querySelector('.photo-positioning-content');return content.scrollWidth<=content.clientWidth+1;})()`));
      }
      // Return to the harness's 1366×768 window: the workspace checks below run at a supported size, not at the
      // below-minimum 1024×620 used only for the overflow check above.
      await browser.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
      // Leave the two estimates unplaced here so the later point-specific checks stay isolated.
      for (const row of rows.filter((item) => item.options.includes('GMI – ledningsmidtpunkt (anslått)'))) {
        await browser.evaluate(`(() => {const select=${sourceWizard}.querySelector('li[data-photo-id="${row.id}"] select');select.value='';select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      }
      await click(browser, 'Neste');
      assert.equal(await browser.evaluate(markers), 0, 'summary still writes no accepted positions');
      assert.match(await browser.evaluate(`${sourceWizard}.querySelector('[data-kontroll="positions"]').innerText`), /3 plasseringer valgt/);
      await click(browser, 'Lagre endringer');
      await browser.waitFor(`${sourceWizard}?.dataset.saved`);
      assert.match(await browser.evaluate(`${sourceWizard}.querySelector('[data-positioning-receipt]').innerText`), /Posisjoner: 3 plassert/);
      await click(browser, 'Lukk');
      await browser.waitFor(`!${sourceWizard}`);
      assert.equal(await browser.evaluate(markers), 3);
      await click(browser, 'Lukk FOTO', 'document');
      await click(browser, 'Legg til fil', 'document');
      await browser.waitFor('document.querySelector("input[type=file]")');
      await browser.evaluate('window.confirm = () => true');
      await setPhotoFiles(browser, 'input[type=file]', [sourceFile]);
      await browser.waitFor('document.body.innerText.includes("points-and-lines")');
      await click(browser, 'Åpne FOTO', 'document');
      await browser.waitFor('document.querySelector(".photo-workspace-shell")');
      assert(await browser.evaluate(`(() => {
        const pane=document.querySelector('.leaflet-photo-markers-pane'), survey=document.querySelector('.leaflet-marker-pane');
        return pane.querySelectorAll('.photo-camera-marker').length===3 && survey.querySelectorAll('.leaflet-marker-icon').length>=3
          && Number(getComputedStyle(pane).zIndex)>Number(getComputedStyle(survey).zIndex)
          && Number(getComputedStyle(pane).zIndex)<Number(getComputedStyle(document.querySelector('.leaflet-tooltip-pane')).zIndex);
      })()`), 'photo icons above loaded GMI markers, below tooltip/popups');
      assert(await browser.evaluate('document.querySelector(".photo-workspace-collection header").innerText.includes("3 bilder · 5 plasseringer") && document.querySelector(".photo-workspace-collection header").innerText.includes("2 uplassert")'));
      const [a, b] = repeated.map((row) => row.id);
      // Kum A shares exact coordinates with b.png: clicking a stack whose member is active cycles,
      // so start from a photo outside the stack to test plain marker selection.
      await select(rows.find((row) => row.filename === 'line.png').id);
      for (const row of repeated) {
        const label = row.id === a ? 'Kum A' : 'Kum B';
        const marker = `document.querySelector('.leaflet-photo-markers-pane [data-photo-id="${row.id}"]')`;
        assert.match(await browser.evaluate(`${marker}.getAttribute('aria-label')`), new RegExp(label));
        assert.equal(await browser.evaluate(`${marker}.getAttribute('title')`), null);
        await browser.evaluate(`${marker}.click()`);
        await browser.waitFor(`document.querySelector('.photo-workspace-active')?.dataset.photoId===${JSON.stringify(row.id)}`);
      }
      await select(a); await openProvenance();
      assert(await browser.evaluate(`${inspector}.innerText.includes(${JSON.stringify(guids[0])})`));
      assert((await occurrenceContext()).includes('Kum A'));
      await browser.waitFor('document.querySelector(".photo-collection-original img")?.complete');
      const original = await imageUrl(), opened = await browser.evaluate('window.__originalCreated');
      await browser.evaluate('document.querySelector(".photo-preview-open").click()');
      await browser.waitFor('document.querySelector(".photo-image-viewer[open] img")?.src');
      // Pass 1B: the full-screen viewer can navigate between assets, so it owns exactly one original URL
      // for the photo it shows (never one per photo), and revokes it when it closes.
      const viewerUrl = await browser.evaluate('document.querySelector(".photo-image-viewer img").src');
      assert.notEqual(viewerUrl, original);
      assert(await browser.evaluate(`window.__assetUrls.has(${JSON.stringify(viewerUrl)})`));
      assert.equal(await browser.evaluate('window.__originalCreated'), opened + 1);
      await click(browser, 'Lukk', 'document.querySelector(".photo-image-viewer")');
      await browser.waitFor(`!window.__assetUrls.has(${JSON.stringify(viewerUrl)})`);
      assert(await browser.evaluate(`window.__assetUrls.has(${JSON.stringify(original)})`), 'the inspector keeps its own URL');
      const created = await browser.evaluate('window.__originalCreated');
      const aPosition = await positionText();
      await select(b); await openProvenance();
      assert((await occurrenceContext()).includes('Kum B'));
      assert.equal(await imageUrl(), original);
      assert.equal(await browser.evaluate('window.__originalCreated'), created);
      const bPosition = await positionText();
      assert.notEqual(aPosition, bPosition);
      // Move and direction for occurrence B in one Edit-mode session; the sibling A is untouched.
      await enterEditMode(browser);
      assert(await browser.evaluate(`Number(getComputedStyle(document.querySelector('.leaflet-photo-placement-pane')).zIndex)>Number(getComputedStyle(document.querySelector('.leaflet-photo-markers-pane')).zIndex)`));
      await dragSelectedMarker(browser, 35, 15);
      await browser.waitFor('document.querySelector("[data-edit-count]")');
      await browser.evaluate(`(() => {const input=${commandBar}.querySelector('input[type=number]');input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'75');input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await pressKey(browser, 'Enter', KEYS.Enter);
      await browser.waitFor(`${editArrow}?.dataset.degrees === "75"`);
      await saveEdits(browser);
      assert.equal(await browser.evaluate(fact('Kilde')), 'GMI · justert'); // Slice 2: a manual adjustment keeps the original source (provenance)
      await select(a);
      assert.equal(await positionText(), aPosition);
      assert.equal(await browser.evaluate(fact('Retning')), '0° N', 'its own default, untouched by the other occurrence');
      await select(b);
      assert.equal(await browser.evaluate(fact('Retning')), '75° Ø');
      assert(await browser.evaluate(`${arrowOf("document.querySelector('.leaflet-photo-markers-pane .photo-camera-marker-selected')")}?.dataset.degrees === "75"`));
      await openPhotoSources(browser);
      await click(browser, 'Neste');
      assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('li[data-photo-id="${b}"] select').value`), '');
      await closePhotoSources(browser);
      await openPhotoSources(browser);
      await click(browser, 'Kontroller på nytt');
      await savePhotoSource(browser, 'gmi'); await closePhotoSources(browser);
      assert.equal(await browser.evaluate('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length'), 5);
      await removeOccurrence(a);
      assert.equal(await browser.evaluate(markers), 2);
      await select(b);
      assert.equal(await imageUrl(), original);
      assert.equal(await browser.evaluate('window.__assetUrls.size'), 1);
      await removeOccurrence(b);
      await removeOccurrence(rows.find((row) => row.filename === 'a.png' && !row.options.includes('GMI – objektposisjon')).id);
      assert.equal(await browser.evaluate(`window.__assetUrls.has(${JSON.stringify(original)})`), false);
      assert.equal(await browser.evaluate(markers), 1);
    } finally {
      await browser.close();
      if (path.dirname(path.resolve(directory)) !== root || !path.basename(directory).startsWith('gmi-placements-ui-')) throw new Error('Unsafe temporary fixture directory');
      await rm(directory, { recursive: true, force: true });
    }
  });
