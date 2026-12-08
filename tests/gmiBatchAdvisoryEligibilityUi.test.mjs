// M05 production browser check: advisory SJEKK corrections in Masseendring. Synthetic fixture only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { setPhotoFiles, clickSourceControl } from './helpers/photoSourceWorkflow.mjs';
import { gmiFieldBatchFixture } from './helpers/gmiFieldBatchFixture.mjs';
import { loadGmiDocument, verifyCellChanges } from './helpers/gmiEditHarness.mjs';

const app = process.env.PHOTO_UI_URL;
const inspector = 'document.querySelector("[data-gmi-batch-inspector]")';
const workspace = 'document.querySelector(".gmi-edit-workspace")';
const bar = 'document.querySelector("[data-gmi-selection-bar]")';
const risk = 'document.querySelector("dialog[open][data-gmi-confirm=batch-risk]")';
const guard = 'document.querySelector("dialog[open][data-gmi-confirm=workspace]")';
const grid = 'document.querySelector("[role=grid]")';
const box = (index) => `${grid}.querySelector('[data-table-row="${index}"] input[type=checkbox]')`;
const row = (index) => `${grid}.querySelector('[data-table-row="${index}"]')`;
const dialog = 'document.querySelector(".delivery-wizard[open]")';
const actions = `${inspector}.querySelector('[data-gmi-batch-manual-actions]')`;

test('M05 production: bulk clearing of advisory Bredde SJEKK, one-decision manual inclusion and verified export',
  { skip: !app || !chromePath, timeout: 240000 }, async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'gmi-m05-ui-'));
    const file = path.join(directory, 'Synthetic M05.gmi');
    // 0–3 ANB with Bredde (no approved applicability → SJEKK), 4–5 STR (not applicable), 6 INR (optional, supported).
    const bytes = gmiFieldBatchFixture({ pointFields: ['Tema', 'Bredde', 'Merknad'],
      points: [['ANB', '650', ''], ['ANB', '800', ''], ['ANB', '650', ''], ['ANB', '650', ''], ['STR', '', ''], ['STR', '', ''], ['INR', '', '']],
      lineFields: ['Tema', 'Merknad'], lines: [['VL', '']] });
    await writeFile(file, bytes);
    const browser = await openTestChrome();
    const click = (label, root = inspector) => clickSourceControl(browser, label, root);
    const change = (selector, value) => browser.evaluate(`(() => { const e=${selector}, select=e.tagName==='SELECT';
      Object.getOwnPropertyDescriptor(select?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});
      e.dispatchEvent(new Event(select?'change':'input',{bubbles:true})); })()`);
    const field = `${inspector}.querySelector('[aria-label="Felt for masseendring"]')`;
    const value = `${inspector}.querySelector('[aria-label="Ny verdi"]')`;
    const mode = (name) => browser.evaluate(`Array.from(${inspector}.querySelectorAll('.gmi-batch-modes label')).find(e=>e.innerText.trim()===${JSON.stringify(name)}).querySelector('input').click()`);
    const ready = () => browser.waitFor(`${inspector}.getAttribute('aria-busy')==='false' && ${inspector}.querySelector('[data-gmi-batch-dry-run]')?.innerText.includes('OK')`);
    const changed = () => browser.evaluate(`${inspector}.querySelector('[data-gmi-batch-changed]').dataset.gmiBatchChanged`);
    const count = () => browser.evaluate(`${workspace}.querySelectorAll('[data-change-set]').length`);
    const select = async (scope, indices) => {
      if (await browser.evaluate(`Boolean(${inspector})`)) {
        await browser.evaluate(`document.querySelector('[data-gmi-batch-inspector]').querySelector('[data-gmi-batch-cancel]').click()`);
        if (await browser.evaluate(`Boolean(${guard})`)) await click('Forkast skjemaet', guard);
      }
      if (await browser.evaluate(`Boolean(${bar})`)) await click('Fjern utvalg', bar);
      await click(scope, 'document.querySelector("[data-table-geometry]")');
      await browser.waitFor(box(indices[0]));
      for (const index of indices) await browser.evaluate(`${box(index)}.click()`);
      await click(`Rediger valgte (${indices.length})`, bar); await browser.waitFor(inspector);
    };
    const shots = process.env.GMI_EDIT_SCREENSHOT_DIR;
    try {
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); window.confirm=()=>true;' });
      await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)'); await click('Lukk Om appen', 'document');
      await setPhotoFiles(browser, 'input[type=file]', [file]);
      await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');
      await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');

      await t.test('reported case: three ANB with Bredde SJEKK are cleared together with one confirmation', async () => {
        await select('Punkter', [0, 1, 2]);
        await change(field, 'Bredde'); await mode('Tøm verdi');
        await click('Forhåndsvis endringer'); await ready();
        assert.equal(await changed(), '3', 'all three selected ANB are included without manual inclusion');
        const text = await browser.evaluate(`${inspector}.innerText`);
        assert.doesNotMatch(text, /Hoppes over/);
        assert.doesNotMatch(text, /Manuelt inkludert/);
        assert.match(await browser.evaluate(`${inspector}.querySelector('[data-gmi-batch-dry-run]').innerText`), /3 SJEKK løst/);
        assert.equal(await browser.evaluate(`Array.from(${grid}.querySelectorAll('.gmi-manual-toggle')).length`), 0);
        assert.equal(await browser.evaluate(`${inspector}.querySelector('[data-gmi-batch-stage-action]').disabled`), false);
        await click('Legg til endringer'); await browser.waitFor(risk);
        const review = await browser.evaluate(`${risk}.innerText`);
        assert.match(review, /^Bekreft masseendring/);
        assert.match(review, /3 utfylte verdier overskrives/);
        assert.doesNotMatch(review, /manuelt/i);
        assert.match(review, /Ingen nye FEIL eller SJEKK/);
        await click('Godkjenn og legg til', risk); await browser.waitFor(`${inspector}.dataset.batchStep==='3'`);
        assert.equal(await count(), 1);
        assert.match(await browser.evaluate(`${inspector}.querySelector('.gmi-change-detail-title').innerText`), /^Tøm Bredde/);
      });

      await t.test('writing a value outside the recommendation: one bulk inclusion, still explicitly confirmed', async () => {
        await select('Punkter', [4, 5, 6]);
        await change(field, 'Bredde'); await mode('Sett verdi'); await change(value, '650');
        await click('Forhåndsvis endringer'); await ready();
        assert.equal(await changed(), '1', 'only the supported INR changes by default; STR stays a manual decision');
        await browser.evaluate(`${inspector}.querySelector('.gmi-batch-advanced input').click()`);
        await browser.waitFor(actions);
        const all = await browser.evaluate(`${actions}.querySelector('[data-gmi-batch-manual-all]').innerText.trim()`);
        assert.equal(all, 'Inkluder 2 punkter manuelt');
        for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [2560, 1305], [2048, 1050], [1707, 860]]) {
          await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
          await browser.evaluate(`${actions}.scrollIntoView({block:'center'})`);
          const box = await browser.evaluate(`(() => { const b=${actions}.querySelector('button').getBoundingClientRect(), p=${inspector}.getBoundingClientRect();
            const lh=parseFloat(getComputedStyle(${actions}.querySelector('button')).lineHeight)||16;
            return { inside: b.left>=p.left && b.right<=p.right+0.5, oneLine: b.height < 2*lh + 8, overflow: document.documentElement.scrollWidth>${width} }; })()`);
          assert.deepEqual(box, { inside: true, oneLine: true, overflow: false }, `${width}×${height}`);
          if (shots) {
            await mkdir(shots, { recursive: true });
            const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
            await writeFile(path.join(shots, `m05-manual-actions-${width}x${height}.png`), Buffer.from(data, 'base64'));
          }
        }
        await browser.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
        await browser.evaluate(`${actions}.querySelector('[data-gmi-batch-manual-all]').focus()`);
        assert.equal(await browser.evaluate(`document.activeElement.matches('.gmi-focus-ring')`), true);
        await click('Inkluder 2 punkter manuelt'); await ready();
        assert.equal(await changed(), '3');
        assert.equal(await browser.evaluate(`Boolean(${actions}.querySelector('[data-gmi-batch-manual-all]'))`), false, 'nothing left to include');
        const pressed = await browser.evaluate(`[${row(4)}, ${row(5)}].map(r=>r?.querySelector('.gmi-manual-toggle')?.getAttribute('aria-pressed'))`);
        assert.deepEqual(pressed, ['true', 'true'], 'each row shows its manual inclusion and can still be undone individually');
        // Per-object refinement still works after the bulk decision.
        await browser.evaluate(`${row(4)}.querySelector('.gmi-manual-toggle').click()`); await ready();
        assert.equal(await changed(), '2');
        assert.equal(await browser.evaluate(`${actions}.querySelector('[data-gmi-batch-manual-all]').innerText.trim()`), 'Inkluder 1 punkt manuelt');
        await click('Fjern manuelle tillegg'); await ready();
        assert.equal(await changed(), '1');
        await click('Inkluder 2 punkter manuelt'); await ready();
        await click('Legg til endringer'); await browser.waitFor(risk);
        const review = await browser.evaluate(`${risk}.innerText`);
        assert.match(review, /^Bekreft manuelt overstyrt masseendring/);
        assert.match(review, /2 manuelt inkludert/);
        await click('Godkjenn og legg til', risk); await browser.waitFor(`${inspector}.dataset.batchStep==='3'`);
        assert.equal(await count(), 2);
      });

      await t.test('undo/redo and a GMI-only download change exactly the confirmed cells', async () => {
        await click('Angre siste retting', workspace); await browser.waitFor(`${workspace}.querySelectorAll('[data-change-set]').length===1`);
        await click('Gjør om retting', workspace); await browser.waitFor(`${workspace}.querySelectorAll('[data-change-set]').length===2`);
        await browser.evaluate(`${workspace}.querySelector('.gmi-edit-download').click()`); await browser.waitFor(dialog);
        await click('Kontroller leveransen', dialog); await browser.waitFor(`${dialog}.dataset.exportPhase==='ready'`);
        await click('Neste', dialog);
        const downloads = await mkdtemp(path.join(directory, 'download-'));
        await browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
        await click('Last ned GMI', dialog); await browser.waitFor(`${dialog}.dataset.exportPhase==='done'`);
        const name = await browser.evaluate(`${dialog}.querySelector('[data-downloaded-filename]').innerText`);
        let output;
        for (let attempt = 0; attempt < 100; attempt++) {
          try { output = new Uint8Array(await readFile(path.join(downloads, name))); break; } catch { await new Promise(resolve => setTimeout(resolve, 50)); }
        }
        assert(output, 'actual downloaded file');
        const edits = [0, 1, 2].map((sourceIndex) => ({ scope: 'point', sourceIndex, field: 'Bredde', lexeme: '' }))
          .concat([4, 5, 6].map((sourceIndex) => ({ scope: 'point', sourceIndex, field: 'Bredde', lexeme: '650' })));
        assert.deepEqual(verifyCellChanges(loadGmiDocument(bytes), output, edits).failures, [], 'only the confirmed cells differ; ANB 3 is untouched');
        await click('Lukk', dialog);
      });
      assert.deepEqual(new Uint8Array(await readFile(file)), new Uint8Array(bytes));
      assert.equal(browser.events.filter(event => event.method === 'Runtime.exceptionThrown').length, 0);
    } finally {
      await browser.close();
      if (path.dirname(path.resolve(directory)) !== path.resolve(tmpdir()) || !path.basename(directory).startsWith('gmi-m05-ui-')) throw new Error('Unsafe fixture path');
      await rm(directory, { recursive: true, force: true });
    }
  });
