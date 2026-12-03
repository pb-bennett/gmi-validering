// M8 browser test: per-occurrence combined-delivery choices in normal FOTO browsing.
// Synthetic files only. Needs PHOTO_UI_URL (a running production build); saves screenshots with PHOTO_SCREENSHOT_DIR.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gpsPng } from './helpers/photoGpsFixtures.mjs';
import { gmiFile } from './helpers/gmiPhotoFixtures.mjs';
import { createLayerWithoutPlacement, waitForThumbnails } from './helpers/photoImportWizard.mjs';
import { clickSourceControl as click, closePhotoSources, savePhotoSource, setPhotoFiles, stagePhotoSource } from './helpers/photoSourceWorkflow.mjs';

const app = process.env.PHOTO_UI_URL;
const inspector = 'document.querySelector(".photo-workspace-inspector")';
const section = `${inspector}.querySelector('section[aria-label="Samlet levering"]')`;
const rowOf = (text) => `Array.from(document.querySelectorAll('.photo-workspace-list li[data-photo-id]')).find((row) => row.innerText.includes(${JSON.stringify(text)}))`;
const screenshot = async (browser, name) => {
  if (!process.env.PHOTO_SCREENSHOT_DIR) return;
  await mkdir(process.env.PHOTO_SCREENSHOT_DIR, { recursive: true });
  const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(process.env.PHOTO_SCREENSHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
};

test('FOTO delivery intent: compact inspector toggle, direct-click planning, independent occurrences, filter and laptop/mobile widths',
  { skip: !chromePath || !app, timeout: 240000 }, async () => {
    const directory = await mkdtemp(path.join(path.resolve(tmpdir()), 'photo-delivery-ui-'));
    const browser = await openTestChrome();
    const names = ['a.png', 'b.png', 'c.png', 'd.png'], files = names.map((name) => path.join(directory, name));
    const sourceFile = path.join(directory, 'leveranse.gmi');
    await Promise.all(files.map((file) => writeFile(file, gpsPng())));
    await writeFile(sourceFile, Buffer.from(await gmiFile([
      { guid: '00000000-0000-4000-8000-000000000001', label: 'Kum 1', hyperlink: 'h:1(link:"a.png") ', xyz: '581930 6566000 1' },
      { guid: '00000000-0000-4000-8000-000000000002', label: 'Kum 2', hyperlink: 'h:1(link:"a.png") ', xyz: '582030 6566100 1' },
      { guid: '00000000-0000-4000-8000-000000000003', label: 'Kum 3', hyperlink: 'h:1(link:"b.png") ', xyz: '582050 6566120 1' },
      { scope: 'line', guid: '00000000-0000-4000-8000-000000000010', label: 'Ledning', hyperlink: 'h:1(link:"c.png") ' },
    ]).arrayBuffer()));
    const select = async (text) => {
      await browser.evaluate(`${rowOf(text)}.querySelector('button.photo-workspace-row').click()`);
      await browser.waitFor(`${rowOf(text)}.querySelector('button.photo-workspace-row').getAttribute('aria-pressed')==='true' && ${section}`);
    };
    // The compact GMI/GML toggle: rounded pill buttons in a radiogroup.
    const option = (key) => `${section}.querySelector('[role=radio][data-destination="${key}"]')`;
    const pressKey = async (key, keyCode, code = key) => {
      await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, ...(key === ' ' ? { text: ' ' } : {}) });
      await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
    };
    const pill = (text) => browser.evaluate(`${rowOf(text)}.querySelector('.photo-delivery-pill')?.innerText || null`);
    const noOverflow = () => browser.evaluate(`['.photo-workspace-collection', '.photo-workspace-inspector'].every((selector) => {
      const element = document.querySelector(selector); return element && element.scrollWidth <= element.clientWidth + 1; })`);
    try {
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear();' });
      await browser.send('Page.navigate', { url: app + '?testmodus=1' });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
      await browser.evaluate('document.querySelector(`button[aria-label="Lukk Om appen"]`).click()');
      await click(browser, 'Bilder', 'document');
      await setPhotoFiles(browser, 'input[aria-label="Velg bildefiler"]', files);
      await waitForThumbnails(browser);
      await createLayerWithoutPlacement(browser);
      await stagePhotoSource(browser, sourceFile, 'gmi');
      await savePhotoSource(browser, 'gmi');
      await closePhotoSources(browser);
      await browser.waitFor('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length === 5');

      // Defaults: linked occurrences keep their link; every row shows its destination; no summary line.
      await select('Kum 1');
      assert.equal(await browser.evaluate(`${option('gmi')}.getAttribute('aria-checked')`), 'true');
      assert.equal(await browser.evaluate(`${option('gml')}.getAttribute('aria-checked')`), 'false');
      assert.match(await browser.evaluate(`${section}.querySelector('[role=radiogroup]').getAttribute('aria-label')`), /^Leveringsvalg for a.png · .*Kum 1/);
      assert.deepEqual(await Promise.all(['Kum 1', 'Kum 2', 'Kum 3', 'c.png', 'd.png'].map(pill)), ['GMI', 'GMI', 'GMI', 'GMI', 'Ikke']);
      assert.equal(await browser.evaluate('Boolean(document.querySelector(".photo-delivery-summary"))'), false);
      assert.equal(await browser.evaluate(`${section}.querySelectorAll('input').length`), 0, 'compact pills, no permanent radio list');
      const switcher = `${inspector}.querySelector('.photo-occurrence-switcher')`;
      assert.match(await browser.evaluate(`Array.from(${switcher}.querySelectorAll('button')).map((b) => b.getAttribute('aria-label')).join('|')`), /Kum 2 · Punkt 2 · levering: beholdes i gmi/);
      assert(await browser.evaluate(`${switcher}.parentElement.nextElementSibling.matches('.photo-inspector-preview')`));

      // One click on GML in the inspector: Kum 1 only, at once; Kum 2 (same photograph) keeps its link.
      await browser.evaluate(`${option('gml')}.click()`);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);
      assert.equal(await pill('Kum 1'), 'GML');
      assert.equal(await pill('Kum 2'), 'GMI');
      const text = await browser.evaluate(`${section}.innerText`);
      assert(!text.includes('fjernes først når en samlet leveranse lages senere'), 'the link-removal explanation lives in the export wizard');
      assert(text.includes('Mangler for GML: godkjent plassering'), 'readiness is shown once, the choice is kept');
      assert.equal(await browser.evaluate('Boolean(document.querySelector(".photo-delivery-summary"))'), false);
      assert.match(await browser.evaluate('document.querySelector(".photo-delivery-counts").innerText'), /GML 1\b/);
      assert.match(await browser.evaluate(`Array.from(${switcher}.querySelectorAll('button')).find((b) => b.innerText.includes('Kum 2')).innerText`), /GMI$/);
      await browser.evaluate(`${section}.scrollIntoView({ block: 'center' }); window.scrollTo(0, 0); document.scrollingElement.scrollTop = 0;`);
      await screenshot(browser, 'm8-inspector-transfer');

      // Keyboard: arrows move and choose within the two-position control.
      await browser.evaluate(`${option('gml')}.focus()`);
      await pressKey('ArrowLeft', 37);
      await browser.waitFor(`${option('gmi')}.getAttribute('aria-checked') === 'true' && document.activeElement === ${option('gmi')}`);
      await pressKey('ArrowRight', 39);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);
      assert.equal(await pill('Kum 2'), 'GMI');

      // Third choice is explicit; arrows include it and restoring a pill returns to GMI.
      await pressKey('ArrowRight', 39);
      await browser.waitFor(`${option('excluded')}.getAttribute('aria-checked') === 'true' && document.activeElement === ${option('excluded')}`);
      assert.equal(await pill('Kum 1'), 'Ikke');
      assert.equal(await pill('Kum 2'), 'GMI');
      assert.match(await browser.evaluate(`${section}.innerText`), /Bildefilen er fortsatt med via andre/);
      // U10 (2026-12-03, deliberate update): the explanation is in the shared tooltip, not a native title.
      assert.match(await browser.evaluate(`${option('excluded')}.dataset.iconTooltip`), /Behold bildet i FOTO/);
      assert.equal(await browser.evaluate(`${option('excluded')}.getAttribute('title')`), null);
      assert.equal(await browser.evaluate('Boolean(document.querySelector(".photo-delivery-summary"))'), false);
      assert.match(await browser.evaluate('document.querySelector(".photo-delivery-counts").innerText'), /GML 0\b/);
      for (const [width, height] of [[1280, 720], [1366, 768]]) {
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        assert(await noOverflow());
        await browser.evaluate('new Promise(resolve => setTimeout(resolve, 200))');
        assert.deepEqual(await browser.evaluate(`(() => { const s=getComputedStyle(${option('excluded')}); return [s.backgroundColor,s.color]; })()`), ['rgb(203, 213, 225)', 'rgb(15, 23, 42)']);
        await screenshot(browser, `slice1-partial-exclusion-${width}x${height}`);
      }
      await browser.evaluate(`${option('excluded')}.focus()`);
      await pressKey('ArrowRight', 39);
      await browser.waitFor(`${option('gmi')}.getAttribute('aria-checked') === 'true'`);
      await browser.evaluate(`${option('gml')}.click()`);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);

      // Navigation: to Kum 2 through the occurrence switcher, to another photo and back.
      await browser.evaluate(`Array.from(${switcher}.querySelectorAll('button')).find((item) => item.innerText.includes('Kum 2')).click()`);
      await browser.waitFor(`${rowOf('Kum 2')}.querySelector('button.photo-workspace-row').getAttribute('aria-pressed')==='true'`);
      assert.equal(await browser.evaluate(`${option('gmi')}.getAttribute('aria-checked')`), 'true');
      await select('d.png');
      await select('Kum 1');
      assert.equal(await browser.evaluate(`${option('gml')}.getAttribute('aria-checked')`), 'true', 'the decision survives inspector navigation');

      // Unlinked photos offer «Ikke med» and GML. A line occurrence can switch from its GMI default to GML and back.
      await select('d.png');
      assert.deepEqual(await browser.evaluate(`Array.from(${section}.querySelectorAll('[role=radio]')).map((b) => b.innerText.trim())`), ['Ikke', 'GML']);
      await browser.evaluate(`${option('gml')}.click()`);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);
      assert.equal(await pill('d.png'), 'GML');
      await select('c.png');
      assert(await browser.evaluate(`${option('gml')}.getAttribute('aria-disabled') !== 'true'
        && ${option('gmi')}.getAttribute('aria-checked') === 'true'`));
      await browser.evaluate(`${option('gml')}.click()`);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);
      assert.equal(await pill('c.png'), 'GML');
      await browser.evaluate(`${option('gmi')}.click()`);
      await browser.waitFor(`${option('gmi')}.getAttribute('aria-checked') === 'true'`);

      // Delivery controls are available directly in ordinary browsing.
      assert.equal(await browser.evaluate('document.querySelectorAll(".photo-delivery-bar").length'), 0);
      const counts = () => browser.evaluate(`Array.from(document.querySelectorAll('.photo-delivery-counts > span')).map(e => e.innerText).join(' | ')`);
      assert.equal(await counts(), 'GMI 3 | GML 2');
      const planRow = async (name, expected) => {
        await browser.evaluate(`${rowOf(name)}.querySelector('button.photo-delivery-row-button').click()`);
        await browser.waitFor(`${rowOf(name)}.querySelector('.photo-delivery-pill')?.innerText === ${JSON.stringify(expected)}`);
      };
      await select('Kum 1');
      await browser.evaluate(`${option('excluded')}.click()`);
      await browser.waitFor(`${option('excluded')}.getAttribute('aria-checked') === 'true'`);
      assert.equal(await counts(), 'GMI 3 | GML 1 | Ikke 1');
      await browser.evaluate(`${rowOf('Kum 1')}.querySelector('button.photo-delivery-row-button').click()`);
      await browser.waitFor(`${option('gmi')}.getAttribute('aria-checked') === 'true'`);
      await browser.evaluate(`${rowOf('Kum 1')}.querySelector('button.photo-delivery-row-button').click()`);
      await browser.waitFor(`${option('gml')}.getAttribute('aria-checked') === 'true'`);
      // Row, filename and thumbnail navigate in planning without changing decisions.
      await select('Kum 2');
      assert.equal(await pill('Kum 2'), 'GMI');
      assert.equal(await browser.evaluate(`${option('gmi')}.getAttribute('aria-checked')`), 'true');
      await browser.evaluate(`${rowOf('Kum 1')}.querySelector('.photo-workspace-filename').click()`);
      await browser.waitFor(`${rowOf('Kum 1')}.querySelector('.photo-workspace-row').getAttribute('aria-pressed') === 'true'`);
      await browser.evaluate(`${rowOf('Kum 2')}.querySelector('img').click()`);
      await browser.waitFor(`${rowOf('Kum 2')}.querySelector('.photo-workspace-row').getAttribute('aria-pressed') === 'true'`);
      assert.equal(await pill('Kum 2'), 'GMI');
      await select('Kum 1');
      const mapPosition = () => browser.evaluate(`Array.from(document.querySelectorAll('.leaflet-map-pane, .leaflet-marker-icon')).map(e => e.style.transform)`);
      await browser.evaluate('new Promise(resolve => setTimeout(resolve, 600))');
      const beforeMap = await mapPosition();
      await planRow('Kum 2', 'GML');
      assert.equal(await pill('Kum 1'), 'GML', 'sibling occurrence unchanged');
      assert.equal(await browser.evaluate(`${rowOf('Kum 1')}.querySelector('.photo-workspace-row').getAttribute('aria-pressed')`), 'true', 'destination editing does not navigate');
      assert.deepEqual(await mapPosition(), beforeMap, 'destination editing does not pan or zoom');
      assert.match(await browser.evaluate(`document.querySelector('.photo-delivery-announcement').innerText`), /^a\.png · .*Kum 2: Overføres til GML$/);
      await planRow('Kum 3', 'GML');
      await planRow('d.png', 'Ikke');
      assert.equal(await counts(), 'GMI 1 | GML 3 | Ikke valgt 1');
      assert.match(await browser.evaluate(`${rowOf('Kum 2')}.querySelector('button.photo-delivery-row-button').getAttribute('aria-label')`), /Overføres til GML\. Klikk for å velge Ikke med i leveransen/);
      // Keyboard activation of the destination button: Space toggles it back.
      await browser.evaluate(`${rowOf('Kum 2')}.querySelector('button.photo-delivery-row-button').focus()`);
      await pressKey(' ', 32, 'Space');
      await browser.waitFor(`${rowOf('Kum 2')}.querySelector('.photo-delivery-pill')?.innerText === 'Ikke'`);
      await pressKey(' ', 32, 'Space');
      await browser.waitFor(`${rowOf('Kum 2')}.querySelector('.photo-delivery-pill')?.innerText === 'GMI'`);
      await planRow('d.png', 'GML');
      // The row control cycles line occurrences independently as well.
      await planRow('c.png', 'GML');
      await planRow('c.png', 'Ikke');
      await planRow('c.png', 'GMI');
      assert.deepEqual(await Promise.all(['Kum 1', 'Kum 2', 'Kum 3', 'd.png'].map(pill)), ['GML', 'GMI', 'GML', 'GML']);
      assert.equal(await browser.evaluate('document.querySelectorAll("button button").length'), 0);
      for (const [width, height] of [[1280, 720], [1366, 768]]) {
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await select('Kum 1');
        assert(await noOverflow());
        const styles = await browser.evaluate(`['gmi','gml'].map(key => {
          const e = document.querySelector('.photo-delivery-row-button[data-destination='+key+']');
          const s = getComputedStyle(e); return [s.backgroundColor,s.color]; })`);
        assert.deepEqual(styles, [['rgb(96, 165, 250)', 'rgb(15, 23, 42)'], ['rgb(74, 222, 128)', 'rgb(15, 23, 42)']]);
        assert.deepEqual(await browser.evaluate(`(() => {const s=getComputedStyle(${option('gml')}); return [s.backgroundColor,s.color];})()`), styles[1]);
        await screenshot(browser, `sidebar-destinations-${width}x${height}`);
      }
      await browser.evaluate('document.querySelector(".photo-workspace-collection").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))');
      await browser.waitFor('!document.querySelector(".photo-delivery-bar")');
      assert.equal(await browser.evaluate('Boolean(document.querySelector(".photo-delivery-summary"))'), false);
      assert.match(await browser.evaluate('document.querySelector(".photo-delivery-counts").innerText'), /GML 3\b/);
      assert.equal(await browser.evaluate('document.querySelectorAll(".photo-delivery-row-button").length'), 5);
      // Outside planning, a row click opens the photo again and changes nothing.
      await select('Kum 3');
      assert.equal(await pill('Kum 3'), 'GML');

      // Filter by delivery status. Select a matching photo first: a filtered-out active photo stays pinned in the list.
      await select('Kum 1');
      await browser.evaluate('document.querySelector("button[aria-label^=\'Filtrer bilder\']").click()');
      await browser.waitFor('document.querySelector(".photo-filter-panel")');
      const options = await browser.evaluate(`Array.from(document.querySelectorAll('.photo-filter-panel fieldset')).find((item) => item.querySelector('legend').innerText==='Leveringsvalg').innerText`);
      // Slice 2: destination choices like the pills; GML = 2 overføres + 1 uten lenke; «Gjennomgå» only while needed.
      assert.deepEqual(options.split('\n').map((line) => line.trim()).filter(Boolean), ['Leveringsvalg', 'Alle (5)', 'GMI (2)', 'GML (3)', 'Ikke (0)', 'Delvis med (0)']);
      await browser.evaluate(`document.querySelector('.photo-filter-panel input[value="gml"][name$="-delivery"]').click()`);
      await browser.waitFor('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length === 3');
      await screenshot(browser, 'm8-filter-transfer');
      await browser.evaluate(`document.querySelector('.photo-filter-panel input[value="all"][name$="-delivery"]').click()`);
      await browser.waitFor('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length === 5');

      // Laptop and narrow widths: nothing overflows horizontally.
      for (const [width, height] of [[1366, 768], [1280, 720], [1024, 640], [390, 844]]) {
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
        await select('Kum 1');
        assert(await noOverflow(), `no horizontal overflow at ${width}×${height}`);
        await browser.evaluate(`${section}.scrollIntoView({ block: 'center' }); window.scrollTo(0, 0); document.scrollingElement.scrollTop = 0;`);
        await screenshot(browser, `m8-inspector-${width}x${height}`);
      }
    } finally {
      await browser.close();
      if (path.dirname(path.resolve(directory)) !== path.resolve(tmpdir()) || !path.basename(directory).startsWith('photo-delivery-ui-')) throw new Error('Unsafe temporary fixture directory');
      await rm(directory, { recursive: true, force: true });
    }
  });
