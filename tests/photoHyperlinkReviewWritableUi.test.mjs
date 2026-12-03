// Batch 1B.4A production browser: the writable photo hyperlink review end to end on synthetic data — pairing with the
// simplified evidence map, consolidated Kontroll, one atomic save (repeated clicks), receipt, «Kontroller i Validator» on
// the actual Foreslått dataset, FOTO proposed state and locks, Rettinger history, undo/redo, reopening with an active
// transfer and the delivery wizard. No test hook writes state: every step goes through the application's own controls.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gmiText } from './helpers/gmiPhotoFixtures.mjs';
import { gpsPng } from './helpers/photoGpsFixtures.mjs';
import { setPhotoFiles, clickSourceControl, openPhotoSources, closePhotoSources, sourceWizard } from './helpers/photoSourceWorkflow.mjs';
import { waitForThumbnails } from './helpers/photoImportWizard.mjs';

const app = process.env.PHOTO_UI_URL;
const click = (browser, label, root = 'document') => clickSourceControl(browser, label, root);
const dialog = 'document.querySelector(".photo-link-review[open]")';
const workspace = 'document.querySelector(".gmi-edit-workspace")';
const link = (name) => `h:1(link:"${name}" sign:"Synthetic surveyor") `;

test('Batch 1B.4A production: pairing, Kontroll, one atomic save, receipt, Validator on Foreslått, FOTO, Rettinger undo/redo, reopening and delivery',
  { skip: !app || !chromePath, timeout: 300000 }, async (t) => {
    const temporaryRoot = path.resolve(tmpdir()), directory = await mkdtemp(path.join(temporaryRoot, 'gmi-link-save-'));
    const source = path.join(directory, 'Synthetic transfer.gmi');
    const images = ['SYNT_TOPP_1.png', 'SYNT_KUM_1.png'].map((name) => path.join(directory, name));
    // A LOK with one photograph and an SLU without links 0,16 m away (the acceptance shape), an unrelated KUM with its own
    // photograph and further point objects that the evidence map hides by default.
    const objects = [
      { parserId: 293, tema: 'LOK', label: 'SYNT-L293', hyperlink: link('SYNT_TOPP_1.png'), xyz: '581950.000 6566010.000 101.250' },
      { parserId: 108, tema: 'SLU', label: 'SYNT-S8', hyperlink: '', xyz: '581950.096 6566010.128 100.900' },
      { parserId: 12, tema: 'KUM', label: 'SYNT-K12', hyperlink: link('SYNT_KUM_1.png'), xyz: '581964.000 6566024.000 99.000' },
      ...Array.from({ length: 6 }, (_, index) => ({ parserId: 400 + index, tema: 'KUM', label: `SYNT-K${400 + index}`, xyz: `${581952 + index * 2}.000 ${6566012 + index}.000 99.500` })),
      // Batch 1B.4B: a line, so Rettinger opens the Data Table on Ledninger as in the real-data observation.
      { scope: 'line', parserId: 7, tema: 'VL', type: 'VL', label: 'SYNT-V7', guid: '00000000-0000-4000-8000-000000000777', xyz: '581940.000 6566000.000 98.000' },
    ];
    await writeFile(source, Buffer.from(gmiText(objects), 'latin1'));
    await writeFile(images[0], gpsPng({ noLocation: true, captureTime: '2026:09:23 14:38:01' }));
    await writeFile(images[1], gpsPng({ noLocation: true, captureTime: '2026:09:23 14:40:12' }));
    const browser = await openTestChrome();
    const shot = async (name) => {
      if (!process.env.PHOTO_LINK_SCREENSHOT_DIR) return;
      await mkdir(process.env.PHOTO_LINK_SCREENSHOT_DIR, { recursive: true });
      const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(path.join(process.env.PHOTO_LINK_SCREENSHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
    };
    const size = (width, height) => browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const bounded = async (width, height, label) => {
      await size(width, height);
      assert(await browser.evaluate(`(() => {const d=${dialog},r=d.getBoundingClientRect(),pane=d.querySelector('.photo-link-detail, .photo-link-control-body');
        return r.top>=0&&r.bottom<=innerHeight&&d.scrollWidth<=d.clientWidth+1&&pane.scrollWidth<=pane.clientWidth+1
          &&Array.from(d.querySelectorAll('footer button')).every(b=>{const q=b.getBoundingClientRect();return q.bottom<=innerHeight&&q.right<=innerWidth;});})()`), `${label} ${width}×${height}: bounded, footer reachable`);
      await shot(`${label}-${width}x${height}`);
    };
    const openReview = async () => {
      await browser.evaluate('document.querySelector(".photo-tools-trigger").click()');
      await browser.waitFor('document.querySelector(".photo-tools-popup")');
      await browser.evaluate(`Array.from(document.querySelectorAll('.photo-tools-popup button')).find(e=>e.textContent.includes('Gjennomgå bildelenker')).click()`);
      await browser.waitFor(`${dialog}?.querySelector('.photo-link-list button')`);
    };
    const openLok = async () => {
      await browser.evaluate(`Array.from(${dialog}.querySelectorAll('.photo-link-list button')).find(e=>e.innerText.includes('Punkt 293')).click()`);
      await browser.waitFor(`${dialog}.querySelector('.photo-link-detail h3')?.textContent.includes('Punkt 293')`);
    };
    const target = (text) => `Array.from(${dialog}.querySelectorAll('.photo-link-target')).find(e=>e.textContent.includes(${JSON.stringify(text)}))?.querySelector('input')`;
    const footerButton = (text) => `Array.from(${dialog}.querySelectorAll('footer button')).find(e=>e.textContent.trim()===${JSON.stringify(text)})`;
    const mapPaths = (kind) => browser.evaluate(`${dialog}.querySelectorAll('.photo-link-map path.photo-link-map-${kind}').length`);
    const listRow = (filename) => `Array.from(document.querySelectorAll('.photo-workspace-list li[data-photo-id]')).find(li=>li.innerText.includes(${JSON.stringify(filename)}))`;
    try {
      await size(1366, 768);
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); window.confirm=()=>true;' });
      await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)'); await click(browser, 'Lukk Om appen');
      await setPhotoFiles(browser, 'input[type=file]', [source]);
      await browser.waitFor('document.querySelector("button[aria-label=\\"Koble bilder til GMI-laget\\"]")');
      await browser.evaluate('document.querySelector("button[aria-label=\\"Koble bilder til GMI-laget\\"]").click()');
      await browser.waitFor('document.querySelector("input[aria-label=\\"Velg bildefiler\\"]")');
      await setPhotoFiles(browser, 'input[aria-label="Velg bildefiler"]', images);
      await waitForThumbnails(browser);
      await click(browser, 'Neste', 'document.querySelector(".photo-collection-dialog[open]")');
      await browser.waitFor('document.querySelector(".photo-import-review")');
      await click(browser, 'Opprett fotolag', 'document.querySelector(".photo-collection-dialog[open]")');
      await browser.waitFor('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length === 2');
      const fotoRows = () => browser.evaluate(`JSON.stringify(Array.from(document.querySelectorAll('.photo-workspace-list li[data-photo-id]')).map(e=>e.innerText))`);
      const rowsBefore = await fotoRows();

      await t.test('Finding 01: save delivery choices directly from Validator, with cancellation and shared proposal refresh', async () => {
        const foto = listRow('SYNT_TOPP_1.png');
        const dataset = 'document.querySelector("#validation-v2-dataset")';
        const panel = 'document.querySelector("[data-validator-dataset]")';
        const count = `document.querySelector('button[aria-label^="S_HYPERLINK:"] [data-validation-count-slot=error]')`;
        const setChoice = async (destination, row = foto) => {
          await browser.evaluate(`${row}.querySelector('.photo-workspace-row').click()`);
          const control = `document.querySelector('.photo-workspace-inspector .photo-delivery-section [data-destination=${destination}]')`;
          await browser.waitFor(control);
          await browser.evaluate(`${control}.click()`);
          await browser.waitFor(`${control}?.getAttribute('aria-checked') === 'true'`);
        };
        const selectDataset = async (kind) => {
          await browser.waitFor(`${dataset}?.querySelector('option[value=${kind}]:enabled')`);
          await browser.evaluate(`(() => { const s=${dataset}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s,'${kind}'); s.dispatchEvent(new Event('change',{bubbles:true})); })()`);
          await browser.waitFor(`${panel}?.dataset.validatorDataset === '${kind}'`);
        };
        const openValidator = async () => {
          await click(browser, 'Lukk FOTO');
          const layerControl = `document.querySelector('input[aria-label^="Vis lag "]')?.parentElement.querySelector('button[aria-expanded]')`;
          await browser.waitFor(layerControl);
          await browser.evaluate(`if (${layerControl}.getAttribute('aria-expanded') === 'false') ${layerControl}.click()`);
          await browser.waitFor('document.querySelector("button[aria-label=Validator]")');
          await click(browser, 'Validator');
          await selectDataset('proposed');
          await browser.evaluate(`Array.from(document.querySelectorAll('button')).find(e => /^Punkter\\s+\\d+$/.test(e.textContent.trim()))?.click()`);
        };
        const reopenFoto = async () => {
          await click(browser, 'Lukk Validator');
          await browser.waitFor('document.querySelector("[data-photo-layer-open]")');
          await browser.evaluate('document.querySelector("[data-photo-layer-open]").click()');
          await browser.waitFor(foto);
        };
        const draftChoice = async (label, outcome) => {
          await click(browser, 'Gjennomgå i FOTO');
          await browser.waitFor(`${dialog}?.querySelector('.photo-link-list button')?.innerText.includes('Punkt 293')`);
          await openLok();
          await browser.evaluate(`${dialog}.querySelector('.photo-link-group-select input').click()`);
          await browser.waitFor(`${dialog}.querySelector('.photo-link-outcomes')`);
          await browser.evaluate(`Array.from(${dialog}.querySelectorAll('.photo-link-outcomes label')).find(e=>e.textContent.trim()===${JSON.stringify(label)}).click()`);
          await click(browser, 'Kontroll', dialog);
          await browser.waitFor(`${dialog}.querySelector('[data-resolved=true][data-outcome=${outcome}]') && ${footerButton('Lagre endringer')}?.disabled === false`);
          assert.equal(await browser.evaluate('!!document.querySelector(".photo-workspace-shell")'), false);
        };
        const expandRule = async () => {
          const rule = `document.querySelector('button[aria-label^="S_HYPERLINK:"]')`;
          await browser.waitFor(rule);
          await browser.evaluate(`if (${rule}.getAttribute('aria-expanded') !== 'true') ${rule}.click()`);
        };
        await openValidator();
        await browser.waitFor(`${count}?.textContent.trim() === '1'`);
        await expandRule();
        await draftChoice('Ikke med i leveransen', 'exclude');
        await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await browser.waitFor(`!${dialog}`);
        assert.equal(await browser.evaluate(`${count}.textContent.trim()`), '1');
        await draftChoice('Ikke med i leveransen', 'exclude');
        for (const [width, height] of [[1280, 720], [1366, 768]]) await bounded(width, height, 'finding-01-kontroll');
        await click(browser, 'Lagre endringer', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-receipt')?.innerText.includes('Lagret i FOTO')`);
        assert.match(await browser.evaluate(`${dialog}.querySelector('.photo-link-receipt').innerText`), /SYNT_TOPP_1\.png.*Ikke med i leveransen/);
        for (const [width, height] of [[1280, 720], [1366, 768]]) await bounded(width, height, 'finding-01-receipt');
        await click(browser, 'Kontroller i Validator', dialog);
        await browser.waitFor(`!${dialog} && ${panel}?.dataset.validatorDataset === 'proposed' && ${panel}.innerText.includes('Foreslått GMI for samlet levering') && ${count}?.textContent.trim() === ''`);
        await selectDataset('original');
        await browser.waitFor(`${count}?.textContent.trim() === '1'`);
        await reopenFoto();
        await browser.evaluate(`${foto}.querySelector('.photo-workspace-row').click()`);
        await browser.waitFor(`document.querySelector('.photo-workspace-inspector [data-destination=excluded]')?.getAttribute('aria-checked') === 'true'`);
        const exportDialog = 'document.querySelector(".delivery-wizard[open]")';
        await click(browser, 'Eksporter…');
        await browser.waitFor(`${exportDialog}?.querySelector('input[value=combined]:checked')`);
        await browser.evaluate(`${exportDialog}.querySelector('input[value=gmi-only]').click()`);
        const ack = `${exportDialog}.querySelector('[data-delivery-acknowledgement]')`;
        await browser.waitFor(ack);
        assert.equal(await browser.evaluate(`${exportDialog}.querySelector('[data-export-advance]').disabled`), true);
        await browser.evaluate(`${ack}.click()`);
        await browser.waitFor(`!${exportDialog}.querySelector('[data-export-advance]').disabled`);
        await click(browser, 'Lukk eksport', exportDialog);
        await openValidator();
        await browser.waitFor(`${panel}?.innerText.includes('Foreslått GMI for samlet levering') && ${count}?.textContent.trim() === ''`);
        for (const [width, height] of [[1280, 720], [1366, 768]]) {
          await size(width, height);
          assert(await browser.evaluate(`${panel}.scrollWidth <= ${panel}.clientWidth + 1`));
          await shot(`c1-proposal-${width}x${height}`);
        }
        await reopenFoto();
        await setChoice('gmi');
        await openValidator();
        await browser.waitFor(`${count}?.textContent.trim() === '1'`);
        await reopenFoto();

        const sibling = listRow('SYNT_KUM_1.png');
        await setChoice('excluded', sibling);
        await openValidator();
        await browser.waitFor(`${panel}?.innerText.includes('Foreslått GMI for samlet levering') && ${count}?.textContent.trim() === '1'`);
        await expandRule();
        await click(browser, 'Vis detaljer: S_HYPERLINK');
        const finding = `Array.from(document.querySelectorAll('button[aria-label*="objekter i tabell:"]')).find(e => e.closest('[data-validation-tone]')?.dataset.validationTone === 'error')`;
        await browser.waitFor(finding);
        await browser.evaluate(`${finding}.click()`);
        await browser.waitFor(`document.querySelector('[data-table-geometry="punkter"] [data-table-row="0"]')`);
        await draftChoice('Lever som GML', 'gml');
        await click(browser, 'Lagre endringer', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-receipt')?.innerText.includes('Lever som GML')`);
        await click(browser, 'Kontroller i Validator', dialog);
        await browser.waitFor(`!${dialog} && ${panel}?.innerText.includes('Foreslått GMI for samlet levering') && ${count}?.textContent.trim() === ''`);
        await shot('finding-01-gml-proposal-1366x768');
        await reopenFoto();
        await browser.evaluate(`${foto}.querySelector('.photo-workspace-row').click()`);
        await browser.waitFor(`document.querySelector('.photo-workspace-inspector [data-destination=gml]')?.getAttribute('aria-checked') === 'true'`);
        // U9 (S04): reopening over the saved GML shows it as saved (text and icon); ticking starts at «Behold uendret»; the
        // same GML again is no change (no new decision, not saveable); leaving the review writes nothing.
        await openReview(); await openLok();
        const savedGroup = `${dialog}.querySelector('.photo-link-group[data-saved-delivery=gml]')`;
        assert.match(await browser.evaluate(`${savedGroup}.querySelector('[data-saved-delivery-note]').innerText`), /^Lagret i FOTO: Lever som GML\./);
        assert(await browser.evaluate(`Array.from(${dialog}.querySelectorAll('.photo-link-list button[data-saved]')).some(e=>e.innerText.includes('Punkt 293') && e.querySelector('.photo-link-saved-tag svg') && e.innerText.includes('Lagret'))`));
        await browser.evaluate(`${savedGroup}.querySelector('.photo-link-group-select input').click()`);
        await browser.waitFor(`${savedGroup}.querySelector('.photo-link-outcomes input:checked')`);
        assert.equal(await browser.evaluate(`${savedGroup}.querySelector('.photo-link-outcomes input:checked').parentElement.textContent.trim()`), 'Behold uendret');
        await browser.evaluate(`Array.from(${savedGroup}.querySelectorAll('.photo-link-outcomes label')).find(e=>e.textContent.trim()==='Lever som GML').click()`);
        await browser.waitFor(`${savedGroup}.querySelector('[data-decision-note=unchanged]')`);
        await click(browser, 'Kontroll', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-save-status')?.dataset.saveState === 'blocked'`);
        assert.equal(await browser.evaluate(`${dialog}.querySelectorAll('.photo-link-decision').length`), 0, 'no new decision');
        assert.match(await browser.evaluate(`${dialog}.querySelector('.photo-link-saved').innerText`), /Leveringsvalg i FOTO \(1\)[\s\S]*Lagret i FOTO: Lever som GML · beholdes/);
        assert.equal(await browser.evaluate(`${footerButton('Lagre endringer')}.disabled`), true);
        await click(browser, 'Avslutt gjennomgang', dialog); await browser.waitFor(`!${dialog}`);
        await browser.waitFor(`document.querySelector('.photo-workspace-inspector [data-destination=gml]')?.getAttribute('aria-checked') === 'true'`);
        await setChoice('gmi');
        await setChoice('gmi', sibling);
      });

      await t.test('pairing: no automatic recipient; the evidence map shows source, recipient and photograph only, with others on request', async () => {
        await openReview(); await openLok();
        assert.equal(await browser.evaluate(`${dialog}.querySelectorAll('.photo-link-target input:checked').length`), 0);
        await browser.evaluate(`${dialog}.querySelector('.photo-link-group-select input').click()`);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-group[data-active]')`);
        await browser.waitFor(`${target('SLU · Punkt 108')} && !${target('SLU · Punkt 108')}.disabled`);
        assert(await browser.evaluate(`${dialog}.querySelector('.photo-link-target strong')?.textContent === 'SLU · Punkt 108'`), 'the 0,16 m SLU is the nearest candidate');
        await browser.evaluate(`(() => { const input=${target('SLU · Punkt 108')}; input.focus(); input.click(); })()`);
        await browser.waitFor(`${target('SLU · Punkt 108')}?.checked`);
        assert.match(await browser.evaluate(`${dialog}.querySelector('.photo-link-recipient-line').innerText`), /SLU · Punkt 108 · 0,16 m/);
        await browser.evaluate(`${dialog}.querySelector('[aria-label="Foreslått mottaker"]').scrollIntoView({block:'start'})`);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-map path.photo-link-map-recipient')`);
        assert.deepEqual([await mapPaths('source'), await mapPaths('recipient'), await mapPaths('move'), await mapPaths('other')], [1, 1, 1, 0], 'default evidence view');
        // The selected recipient stays visually distinct from the source at 0,16 m: their marker centres are apart.
        const apart = await browser.evaluate(`(() => { const c=(k)=>{const r=${dialog}.querySelector('.photo-link-map path.photo-link-map-'+k).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];};
          const [a,b]=[c('source'),c('recipient')]; return Math.hypot(a[0]-b[0],a[1]-b[1]); })()`);
        assert(apart >= 12, `source and recipient markers are ${apart} px apart`);
        assert.match(await browser.evaluate(`${dialog}.querySelector('.photo-link-map-legend').innerText`), /Kilde: LOK · Punkt 293[\s\S]*Mottaker: SLU · Punkt 108[\s\S]*Bilde:/);
        assert.equal(await browser.evaluate(`getComputedStyle(${dialog}.querySelector('.photo-link-map-controls input')).accentColor`), 'rgb(0, 117, 149)');
        for (const [width, height] of [[1280, 720], [1366, 768]]) await bounded(width, height, 'save-pairing-map');
        await browser.evaluate(`${dialog}.querySelector('.photo-link-map-controls input').click()`);
        await browser.waitFor(`${dialog}.querySelectorAll('.photo-link-map path.photo-link-map-other').length > 0`);
        assert.equal(await mapPaths('recipient'), 1, 'the recipient is not drawn twice');
        await browser.waitFor(`(() => { const box=${dialog}.querySelector('.photo-link-map .leaflet-container').getBoundingClientRect();
          return Array.from(${dialog}.querySelectorAll('.photo-link-map path.photo-link-map-other')).every(p=>{const r=p.getBoundingClientRect();return r.left>=box.left&&r.right<=box.right&&r.top>=box.top&&r.bottom<=box.bottom;}); })()`);
        await shot('save-pairing-map-others-1366x768');
        await browser.evaluate(`${dialog}.querySelector('.photo-link-map-controls input').click()`);
        await browser.waitFor(`${dialog}.querySelectorAll('.photo-link-map path.photo-link-map-other').length === 0`);
      });

      await t.test('Kontroll: complete transfer summary; repeated save clicks save once; the receipt names the change', async () => {
        await click(browser, 'Kontroll', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-save-status')?.dataset.saveState === 'ready'`);
        const row = await browser.evaluate(`${dialog}.querySelector('.photo-link-decision').innerText`);
        for (const part of ['SYNT_TOPP_1.png', 'LOK · Punkt 293', 'SLU · Punkt 108', 'AnleggsID: SYNT-S8', '0,16 m', 'Ingen eksisterende bildereferanser', 'Avklart', 'EPSG:4326'])
          assert(row.includes(part), `Kontroll row shows ${part}: ${row}`);
        // Batch 1B.4B: a review card with labelled facts; «Endre» in its header; no clipped or horizontally squeezed content.
        assert.deepEqual(await browser.evaluate(`Array.from(${dialog}.querySelectorAll('.photo-link-decision dt')).map(e=>e.innerText)`), ['Kilde', 'XY-avstand', 'Mottaker', 'Bilde']);
        assert.equal(await browser.evaluate(`${dialog}.querySelector('.photo-link-decision h5').innerText`), 'SYNT_TOPP_1.png');
        assert(await browser.evaluate(`Boolean(${dialog}.querySelector('.photo-link-decision-head button[aria-label="Endre SYNT_TOPP_1.png på Punkt 293"]'))`));
        assert(await browser.evaluate(`Array.from(${dialog}.querySelectorAll('.photo-link-decision-facts > div')).every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().width>=90)`), 'facts are readable');
        assert.equal(await browser.evaluate(`${footerButton('Lagre endringer')}.disabled`), false);
        assert.equal(await browser.evaluate(`getComputedStyle(${footerButton('Lagre endringer')}).backgroundColor`), 'rgb(0, 117, 149)', 'FOTO teal primary');
        assert.equal(await browser.evaluate(`${dialog}.querySelectorAll('footer .gmi-primary-control').length`), 1, 'one primary action');
        for (const [width, height] of [[1280, 720], [1366, 768]]) await bounded(width, height, 'save-kontroll');
        // Three synchronous clicks: one save.
        await browser.evaluate(`(() => { const b=${footerButton('Lagre endringer')}; b.click(); b.click(); b.click(); })()`);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-receipt')`);
        const receipt = await browser.evaluate(`${dialog}.querySelector('.photo-link-receipt').innerText`);
        assert.match(receipt, /1 bilde flyttet · 1 bildereferanse flyttet/);
        assert.match(receipt, /SYNT_TOPP_1\.png: LOK · Punkt 293 \(AnleggsID SYNT-L293\) → SLU · Punkt 108 \(AnleggsID SYNT-S8\)/);
        assert.match(receipt, /Foreslått i Rettinger\. Originalfilen er uendret\./);
        assert.match(receipt, /Angre siste retting/);
        assert.equal(await browser.evaluate('document.activeElement?.id'), 'photo-link-receipt-heading');
        for (const [width, height] of [[1280, 720], [1366, 768]]) await bounded(width, height, 'save-receipt');
        // Batch 2 (U5, added): the receipt uses the compact completion frame on the same dialog: content-sized up to
        // the completion maximum, centred, with one primary «Lukk».
        for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440]]) {
          await size(width, height); await new Promise((resolve) => setTimeout(resolve, 200));
          const frame = await browser.evaluate(`(() => { const r=${dialog}.getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height),
            cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, primary: Array.from(${dialog}.querySelectorAll('footer .gmi-primary-control')).map((b) => b.innerText.trim()) }; })()`);
          assert.equal(frame.width, Math.min(width >= 1600 && height >= 860 ? 640 : 560, width - 32), `receipt width at ${width}x${height}`);
          assert(frame.height <= Math.min(640, height - 64), `receipt height ${frame.height} at ${width}x${height}`);
          assert(Math.abs(frame.cx - width / 2) <= 1 && Math.abs(frame.cy - height / 2) <= 1, `receipt centred at ${width}x${height}`);
          assert.deepEqual(frame.primary, ['Lukk']);
          await shot(`save-receipt-compact-${width}x${height}`);
        }
        await size(1366, 768);
      });

      await t.test('Kontroller i Validator opens the actual Foreslått dataset on the point S_HYPERLINK rule', async () => {
        await click(browser, 'Kontroller i Validator', dialog);
        await browser.waitFor(`!${dialog} && !document.querySelector('.photo-workspace-shell') && document.querySelector('[data-validator-dataset]')`);
        assert.equal(await browser.evaluate('document.querySelector("[data-validator-dataset]").dataset.validatorDataset'), 'proposed');
        assert.equal(await browser.evaluate('document.querySelector("#validation-v2-dataset").value'), 'proposed');
        await browser.waitFor('document.querySelector(\'button[aria-label^="S_HYPERLINK:"]\')');
        const proposedRule = await browser.evaluate('document.querySelector(\'button[aria-label^="S_HYPERLINK:"]\').getAttribute("aria-label")');
        await size(1366, 768); await shot('save-validator-proposed-1366x768');
        await size(1280, 720); await shot('save-validator-proposed-1280x720');
        await size(1366, 768);
        // The Original dataset still has the source/recipient findings the transfer addresses; Foreslått is evaluated, not marked.
        await browser.evaluate(`(() => { const s=document.querySelector('#validation-v2-dataset'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'original'); s.dispatchEvent(new Event('change',{bubbles:true})); })()`);
        await browser.waitFor('document.querySelector("[data-validator-dataset]").dataset.validatorDataset === "original"');
        await browser.waitFor('document.querySelector(\'button[aria-label^="S_HYPERLINK:"]\')');
        assert.notEqual(await browser.evaluate('document.querySelector(\'button[aria-label^="S_HYPERLINK:"]\').getAttribute("aria-label")'), proposedRule,
          `Foreslått S_HYPERLINK differs from Original (${proposedRule})`);
        await click(browser, 'Lukk Validator');
      });

      await t.test('FOTO shows the moved photograph on the recipient as Foreslått and locks only it; reopening explains the saved transfer', async () => {
        await browser.evaluate('document.querySelector("[data-photo-layer-open]").click()');
        await browser.waitFor('document.querySelector(".photo-workspace-shell")');
        await browser.waitFor(`${listRow('SYNT_TOPP_1.png')}?.innerText.includes('Foreslått: SLU')`)
          .catch(async (error) => { throw new Error(`${error.message}
FOTO list: ${await fotoRows()}`); });
        assert.notEqual(await fotoRows(), rowsBefore);
        await browser.evaluate(`${listRow('SYNT_TOPP_1.png')}.querySelector('.photo-workspace-row').click()`);
        await browser.waitFor(`document.querySelector('.photo-workspace-inspector')?.innerText.includes('Flyttet bildelenke')`);
        const header = `document.querySelector('.photo-inspector-header')`;
        assert.deepEqual(await browser.evaluate(`Array.from(${header}.querySelectorAll('dt')).map((item) => item.textContent)`), ['Original', 'Foreslått']);
        const [original, proposed] = await browser.evaluate(`Array.from(${header}.querySelectorAll('dd')).map((item) => item.textContent)`);
        assert.match(original, /Punkt 293/);
        assert.notEqual(original, proposed);
        assert(await browser.evaluate(`${header}.nextElementSibling.matches('.photo-inspector-preview')`));
        for (const [width, height] of [[1280, 720], [1366, 768]]) {
          await size(width, height);
          await shot(`finding-03-foto-inspector-${width}x${height}`);
        }
        // Unrelated photograph: its delivery choice stays available.
        await browser.evaluate(`${listRow('SYNT_KUM_1.png')}.querySelector('.photo-workspace-row').click()`);
        await browser.waitFor(`document.querySelector('.photo-workspace-inspector [data-destination=excluded]') && !document.querySelector('.photo-workspace-inspector [data-destination=excluded]').disabled
          && document.querySelector('.photo-workspace-inspector [data-destination=excluded]').getAttribute('aria-disabled') !== 'true'`);
        await openReview(); await openLok();
        assert.equal(await browser.evaluate(`${dialog}.querySelector('.photo-link-group[data-saved] .photo-link-group-select input').disabled`), true);
        assert.match(await browser.evaluate(`${dialog}.querySelector('.photo-link-saved-note').innerText`), /Lagret i Rettinger: flyttet til SLU · Punkt 108 i Foreslått/);
        await shot('save-reopened-1366x768');
        await click(browser, 'Avslutt gjennomgang', dialog); await browser.waitFor(`!${dialog}`);
        await openPhotoSources(browser);
        for (let step = 0; step < 3 && await browser.evaluate(`${sourceWizard}.dataset.step !== '3'`); step++) {
          await click(browser, 'Neste', sourceWizard);
        }
        await browser.waitFor(`${sourceWizard}.dataset.step === '3' && ${sourceWizard}.innerText.includes('SYNT-S8')`);
        await closePhotoSources(browser);
        await click(browser, 'Lukk FOTO');
        await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
      });

      await t.test('Batch 1B.4B: «Vis detaljer for 2 punkter» opens Punkter; Kun endrede keeps the ordinary columns with S_HYPERLINK first', async () => {
        const table = 'document.querySelector("[data-table-geometry]")', grid = `${table}.querySelector('[role=grid]')`;
        const geometry = () => browser.evaluate(`${table}.dataset.tableGeometry`);
        const headers = () => browser.evaluate(`Array.from(${grid}.querySelectorAll('[role=columnheader]')).map(e=>e.innerText.trim()).filter(Boolean)`);
        const detail = `document.querySelector('[data-gmi-change-detail][data-variant=history]')`;
        await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
        await browser.waitFor(`${workspace}?.querySelector('[data-gmi-edit-status]') && ${table}?.querySelector('.gmi-edit-table-modes')`);
        assert.equal(await geometry(), 'ledninger', 'a layer with lines opens Rettinger on Ledninger');
        await click(browser, 'Kun endrede', `${table}.querySelector('.gmi-edit-table-modes')`);
        await browser.waitFor(`${table}.querySelector('[data-gmi-table-view=changed]')`);
        assert.equal(await browser.evaluate(`${grid}.querySelectorAll('[data-table-row]').length`), 0, 'the transfer changed no line');
        await browser.evaluate(`${workspace}.querySelectorAll('button[role="tab"]')[1].click()`);
        await browser.waitFor(`Array.from(${workspace}.querySelectorAll('button')).some(e=>e.innerText.trim()==='Vis detaljer for 2 punkter')`);
        await click(browser, 'Vis detaljer for 2 punkter', workspace);
        await browser.waitFor(`${detail} && ${table}.dataset.tableGeometry === 'punkter'`);
        assert.equal(await browser.evaluate(`${table}.querySelector('.gmi-edit-table-modes').dataset.gmiTableView`), 'changed', 'Kun endrede is kept');
        await browser.waitFor(`${grid}.querySelectorAll('[data-table-row]').length === 2 && ${grid}.querySelector('[role=columnheader][data-focus-column]')`);
        assert.equal(await browser.evaluate(`${grid}.querySelectorAll('[data-gmi-changed-cell]').length`), 2, 'the source and recipient S_HYPERLINK cells');
        const changedColumns = await headers();
        assert.deepEqual(changedColumns.slice(0, 3), ['Nr.', 'S_FCODE', 'S_HYPERLINK'], `S_HYPERLINK leads: ${changedColumns}`);
        // AnleggsID is unchanged but stays; Type is empty for every synthetic point, so neither view shows it.
        assert(changedColumns.includes('AnleggsID'), `ordinary columns stay: ${changedColumns}`);
        for (const [width, height] of [[1280, 720], [1366, 768]]) { await size(width, height); await shot(`table-changed-points-${width}x${height}`); }
        await click(browser, 'Foreslått', `${table}.querySelector('.gmi-edit-table-modes')`);
        await browser.waitFor(`${table}.querySelector('[data-gmi-table-view=proposed]')`);
        assert.deepEqual([...await headers()].sort(), [...changedColumns].sort(), 'Foreslått and Kun endrede share the column schema');
        // Closing the details or the user's own geometry choice never switches back.
        await click(browser, 'Ledninger', table);
        await browser.waitFor(`${table}.dataset.tableGeometry === 'ledninger'`);
        await click(browser, 'Lukk detaljer', detail); await browser.waitFor(`!${detail}`);
        assert.equal(await geometry(), 'ledninger');
        await click(browser, 'Lukk Rettinger');
        await browser.waitFor(`!${workspace}`);
      });

      await t.test('Rettinger shows «Flytting av bildelenke» once; undo and redo drive FOTO; the delivery wizard includes the moved link', async () => {
        await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
        await browser.waitFor(`${workspace}?.querySelector('[data-gmi-edit-status]')`);
        await browser.evaluate(`${workspace}.querySelectorAll('button[role="tab"]')[1].click()`);
        await browser.waitFor(`${workspace}.innerText.includes('Flytting av bildelenke')`);
        const history = await browser.evaluate(`${workspace}.innerText`);
        assert.equal(history.match(/Flytting av bildelenke/g).length, 1, 'one history entry after three clicks');
        assert.match(history, /SYNT_TOPP_1\.png/);
        await shot('save-rettinger-history-1366x768');
        await browser.evaluate(`${workspace}.querySelector('button[aria-label="Angre siste retting"]').click()`);
        await browser.waitFor(`!${workspace}.innerText.includes('SYNT_TOPP_1.png: Punkt 293')`);
        await browser.waitFor('document.querySelector("[data-gmi-context-redo]")');
        await browser.evaluate('document.querySelector("[data-gmi-context-redo]").click()');
        await browser.waitFor(`${workspace}.innerText.includes('Flytting av bildelenke')`);
        assert.equal((await browser.evaluate(`${workspace}.innerText`)).match(/Flytting av bildelenke/g).length, 1, 'redo restores without duplicating');
        await browser.evaluate(`${workspace}.querySelector('.gmi-edit-download').click()`);
        const wizard = 'document.querySelector(".delivery-wizard")';
        await browser.waitFor(`${wizard}?.innerText.includes('Flyttede bildelenker')`);
        assert.match(await browser.evaluate(`${wizard}.innerText`), /Flyttede bildelenker (tas med|inkluderes): 1 bilde · 1 bildereferanse/);
        await size(1280, 720); await shot('save-delivery-content-1280x720');
        await size(1366, 768); await shot('save-delivery-content-1366x768');
        // Batch 1B.4B: Kontroll counts the two S_HYPERLINK cells of the transfer as moved links, not as field corrections.
        await browser.evaluate(`(() => { const input=${wizard}.querySelector('input[type=text]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Rettet'); input.dispatchEvent(new Event('input',{bubbles:true})); })()`);
        await click(browser, 'Kontroller leveransen', wizard);
        await browser.waitFor(`${wizard}.dataset.exportPhase === 'ready' && ${wizard}.querySelector('.delivery-summary')`);
        const summary = Object.fromEntries(await browser.evaluate(`Array.from(${wizard}.querySelectorAll('.delivery-summary > div')).map(d=>[d.querySelector('dt').innerText,d.querySelector('dd').innerText])`));
        assert.equal(summary.Rettinger, 'Ingen feltrettinger', JSON.stringify(summary));
        assert.match(summary['Flyttede bildelenker'], /1 bilde · 1 bildereferanse flyttet til et annet punktobjekt i GMI$/);
        assert.doesNotMatch(await browser.evaluate(`${wizard}.innerText`), /testet oppsett|importtest|akseptansetest|Gemini-akseptanse/);
        await size(1280, 720); await shot('save-delivery-kontroll-1280x720');
        await size(1366, 768); await shot('save-delivery-kontroll-1366x768');
        await click(browser, 'Lukk eksport');
        assert.equal((await browser.evaluate(`${workspace}.innerText`)).match(/Flytting av bildelenke/g).length, 1, 'opening the export keeps the transfer');
        // Undo once more: FOTO returns to the original association.
        await browser.evaluate(`${workspace}.querySelector('button[aria-label="Angre siste retting"]').click()`);
        await browser.waitFor('document.querySelector("[data-gmi-context-redo]")');
        await click(browser, 'Lukk Rettinger');
        await browser.evaluate('document.querySelector("[data-photo-layer-open]").click()');
        await browser.waitFor('document.querySelector(".photo-workspace-shell")');
        await browser.waitFor(`${listRow('SYNT_TOPP_1.png')} && !${listRow('SYNT_TOPP_1.png')}.innerText.includes('Foreslått')`);
        assert.equal(await fotoRows(), rowsBefore, 'undo restores the FOTO list');
      });

      await t.test('Preview finding 06: Forkast and saving the same move again passes Kun GMI Kontroll', async () => {
        await click(browser, 'Lukk FOTO');
        await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');
        await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
        await browser.waitFor(`${workspace}?.querySelector('[data-gmi-edit-status]')`);
        await browser.evaluate(`${workspace}.querySelectorAll('button[role="tab"]')[1].click()`);
        await click(browser, 'Gjør om retting', workspace);
        const discard = `${workspace}.querySelector('[data-change-set] button[aria-label^="Forkast "]')`;
        await browser.waitFor(discard);
        await browser.evaluate(`${discard}.click()`);
        await browser.waitFor(`!${discard}`);
        const restore = `${workspace}.querySelector('[data-gmi-context-undo]')`;
        await browser.waitFor(restore);
        await browser.evaluate(`${restore}.click()`);
        await browser.waitFor(discard);
        await browser.waitFor(`${workspace}.querySelector('[data-gmi-context-redo="notice"]')`);
        await browser.evaluate(`${workspace}.querySelector('[data-gmi-context-redo="notice"]').click()`);
        await browser.waitFor(`!${discard}`);
        await click(browser, 'Lukk Rettinger');
        await browser.waitFor('document.querySelector("[data-photo-layer-open]")');
        await browser.evaluate('document.querySelector("[data-photo-layer-open]").click()');
        await browser.waitFor(listRow('SYNT_TOPP_1.png'));
        await openReview(); await openLok();
        await browser.evaluate(`${dialog}.querySelector('.photo-link-group-select input').click()`);
        await browser.waitFor(`${target('SLU · Punkt 108')} && !${target('SLU · Punkt 108')}.disabled`);
        await browser.evaluate(`${target('SLU · Punkt 108')}.click()`);
        await browser.waitFor(`${target('SLU · Punkt 108')}?.checked`);
        await click(browser, 'Kontroll', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-save-status')?.dataset.saveState === 'ready'`);
        await click(browser, 'Lagre endringer', dialog);
        await browser.waitFor(`${dialog}.querySelector('.photo-link-receipt')`);
        // Batch 2 (deliberate update, U5): the receipt's one primary close action is «Lukk».
        await browser.evaluate(`${dialog}.querySelector('[data-link-receipt-close]').click()`);
        await browser.waitFor(`!${dialog}`);
        await click(browser, 'Eksporter…');
        const wizard = 'document.querySelector(".delivery-wizard[open]")';
        const mode = `${wizard}?.querySelector('input[value=gmi-only]')`;
        await browser.waitFor(mode);
        await browser.evaluate(`if (!${mode}.checked) ${mode}.click()`);
        await browser.waitFor(`${wizard}?.querySelector('input[value=gmi-only]:checked')`);
        await browser.waitFor(`${wizard}.querySelector('[data-export-advance]:enabled')`);
        await click(browser, 'Kontroller leveransen', wizard);
        await browser.waitFor(`['ready', 'blocked'].includes(${wizard}.dataset.exportPhase)`);
        assert.equal(await browser.evaluate(`${wizard}.dataset.exportPhase`), 'ready', await browser.evaluate(`${wizard}.innerText`));
        assert.match(await browser.evaluate(`${wizard}.querySelector('.delivery-summary').innerText`), /1 bilde · 1 bildereferanse flyttet til et annet punktobjekt i GMI/);
        for (const [width, height] of [[1280, 720], [1366, 768]]) {
          await size(width, height);
          await shot(`finding-06-kun-gmi-${width}x${height}`);
        }
      });
      assert.equal(browser.events.filter((event) => event.method === 'Runtime.exceptionThrown').length, 0);
    } catch (error) {
      await shot('save-failure');
      console.error(await browser.evaluate('document.body.innerText.slice(-4000)'));
      throw error;
    } finally {
      await browser.close();
      assert.equal(path.dirname(path.resolve(directory)), temporaryRoot);
      await rm(directory, { recursive: true, force: true });
    }
  });
