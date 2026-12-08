// M06 production browser check: material-dependent Trykklasse in Validator («Resultat», «Regel»,
// proposed data) and Rettinger Masseendring (hydraulic clearing, Material consequence), with a
// verified GMI download. Synthetic fixture only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { setPhotoFiles, clickSourceControl } from './helpers/photoSourceWorkflow.mjs';
import { gmiEditBatchFixture } from './helpers/gmiEditBatchFixture.mjs';
import { loadGmiDocument, verifyCellChanges } from './helpers/gmiEditHarness.mjs';

const app = process.env.PHOTO_UI_URL;
const inspector = 'document.querySelector("[data-gmi-batch-inspector]")';
const workspace = 'document.querySelector(".gmi-edit-workspace")';
const bar = 'document.querySelector("[data-gmi-selection-bar]")';
const risk = 'document.querySelector("dialog[open][data-gmi-confirm=batch-risk]")';
const guard = 'document.querySelector("dialog[open][data-gmi-confirm=workspace]")';
const grid = 'document.querySelector("[role=grid]")';
const box = (index) => `${grid}.querySelector('[data-table-row="${index}"] input[type=checkbox]')`;
const dialog = 'document.querySelector(".delivery-wizard[open]")';
const dataset = 'document.querySelector("#validation-v2-dataset")';
const rulePanel = 'document.querySelector("#validation-v2-field-panel-rule")';
const resultPanel = 'document.querySelector("#validation-v2-field-panel-result")';

test('M06 production: C-classes in Validator and Regel, hydraulic clearing and a Material consequence in Masseendring',
  { skip: !app || !chromePath, timeout: 240000 }, async (t) => {
    const directory = await mkdtemp(path.join(tmpdir(), 'gmi-m06-ui-'));
    const file = path.join(directory, 'Synthetic M06.gmi');
    // Tema;Material;SDR;Trykklasse;Ringstivhet — 0–3 reported case (SJK C64), 4 PE100 C64, 5 gravity AF PN10, 6 SJK PN10.
    const bytes = gmiEditBatchFixture({ rows: [
      ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''], ['VL', 'SJK', '', 'C64', ''],
      ['VL', 'PE100', '11.0', 'C64', ''], ['AF', 'BET', '', 'PN10', ''], ['VL', 'SJK', '', 'PN10', ''],
    ] });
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
    const select = async (indices) => {
      if (await browser.evaluate(`Boolean(${inspector})`)) {
        await browser.evaluate(`document.querySelector('[data-gmi-batch-inspector]').querySelector('[data-gmi-batch-cancel]').click()`);
        if (await browser.evaluate(`Boolean(${guard})`)) await click('Forkast skjemaet', guard);
      }
      if (await browser.evaluate(`Boolean(${bar})`)) await click('Fjern utvalg', bar);
      await click('Ledninger', 'document.querySelector("[data-table-geometry]")');
      await browser.waitFor(box(indices[0]));
      for (const index of indices) await browser.evaluate(`${box(index)}.click()`);
      await click(`Rediger valgte (${indices.length})`, bar); await browser.waitFor(inspector);
    };
    const shot = async (name) => {
      if (!process.env.GMI_EDIT_SCREENSHOT_DIR) return;
      await mkdir(process.env.GMI_EDIT_SCREENSHOT_DIR, { recursive: true });
      const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
      await writeFile(path.join(process.env.GMI_EDIT_SCREENSHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
    };
    const openPressureClass = async () => {
      await browser.waitFor(`document.querySelector('button[aria-label^="Trykklasse:"]')`);
      if (await browser.evaluate(`document.querySelector('button[aria-label^="Trykklasse:"]').getAttribute('aria-expanded') !== 'true'`)) {
        await browser.evaluate(`document.querySelector('button[aria-label^="Trykklasse:"]').click()`);
      }
      await click('Vis detaljer: Trykklasse', 'document');
      await browser.waitFor(resultPanel);
    };
    try {
      await browser.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
      await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); window.confirm=()=>true;' });
      await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)'); await click('Lukk Om appen', 'document');
      await setPhotoFiles(browser, 'input[type=file]', [file]);
      await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');

      await t.test('Validator: the reported C64 pipes are not FEIL; mismatches are SJEKK with the M06 explanation', async () => {
        await browser.evaluate(`document.querySelector('[title="Synthetic M06.gmi"]').click()`);
        await browser.waitFor(`document.querySelector('button[aria-label="Validator"]')`);
        await browser.evaluate(`document.querySelector('button[aria-label="Validator"]').click()`);
        await browser.waitFor(dataset);
        await openPressureClass();
        const result = await browser.evaluate(`${resultPanel}.innerText`);
        assert.doesNotMatch(result, /ikke godkjente koder for Trykklasse/);
        // Diagnostic code markers render as literal backticks in this panel, as for every other finding.
        assert.match(result, /1 objekt har Trykklasse som C-klasse uten Material `SJK`: `C64` \(1\)/);
        assert.match(result, /1 objekt med Material `SJK` har Trykklasse som PN-verdi: `PN10` \(1\)/);
        assert.doesNotMatch(result, /Feil i Trykklasse/);
        await shot('m06-validator-result-1366x768');
      });

      await t.test('Regel: Vedlegg A PN table unchanged, supplementary C-classes with their own source', async () => {
        await click('Regel', 'document');
        await browser.waitFor(rulePanel);
        const rule = await browser.evaluate(`${rulePanel}.innerText`);
        assert.match(rule, /Kilde: Innmålingsinstruks Vedlegg A, Kodeverk \/ Trykklasse, side 22/);
        assert.match(rule, /Supplerende C-klasser for duktile støpejernsrør \(SJK\)/);
        assert.match(rule, /C64\s+C64 Største kontinuerlige driftstrykk \(PFA\) 64 bar/);
        assert.match(rule, /Kilde: VA\/Miljø-blad nr\. 16 – Kravspesifikasjon for duktile støpejernsrør, Trykklasse «C» etter NS-EN 545\n/);
        assert.match(rule, /VA\/Miljø-blad nr\. 16 – Kravspesifikasjon for duktile støpejernsrør \(supplerende kilde, NS-EN 545\)/);
        assert.doesNotMatch(rule, /undefined|samsvarer ikke med aktive validatorverdier|avhenger ikke av Material/);
        for (const [width, height] of [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440], [2560, 1305], [2048, 1050], [1707, 860]]) {
          await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
          const heading = `Array.from(${rulePanel}.querySelectorAll('h4')).find(e=>e.innerText.startsWith('Supplerende C-klasser'))`;
          await browser.evaluate(`${heading}.scrollIntoView({block:'center'})`);
          const layout = await browser.evaluate(`(() => { const h=${heading}, table=h.nextElementSibling, panel=${rulePanel}.getBoundingClientRect(), t=table.getBoundingClientRect();
            return { inside: t.left>=panel.left-0.5 && t.right<=panel.right+0.5, overflow: document.documentElement.scrollWidth>${width} }; })()`);
          assert.deepEqual(layout, { inside: true, overflow: false }, `${width}×${height}`);
          await shot(`m06-regel-${width}x${height}`);
        }
        await browser.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
        await click('Lukk feltinspektør', 'document');
        await click('Lukk Validator', 'document');
      });

      await t.test('Masseendring: clearing Trykklasse on a gravity pipe needs no manual inclusion', async () => {
        await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');
        await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
        await browser.waitFor(workspace);
        await select([5]);
        await change(field, 'Trykklasse'); await mode('Tøm verdi');
        await click('Forhåndsvis endringer'); await ready();
        assert.equal(await changed(), '1');
        const text = await browser.evaluate(`${inspector}.innerText`);
        assert.doesNotMatch(text, /Hoppes over|Manuelt inkludert/);
        assert.equal(await browser.evaluate(`Array.from(${grid}.querySelectorAll('.gmi-manual-toggle')).length`), 0);
        assert.match(await browser.evaluate(`${inspector}.querySelector('[data-gmi-batch-dry-run]').innerText`), /1 SJEKK løst/);
        await shot('m06-hydraulic-clear-preview');
        await click('Legg til endringer'); await browser.waitFor(risk);
        const review = await browser.evaluate(`${risk}.innerText`);
        assert.match(review, /^Bekreft masseendring/);
        // Pre-existing wording (also asserted by gmiBatchInspectorUi); recorded for the wording audit, not changed here.
        assert.match(review, /1 utfylte verdier overskrives/);
        assert.doesNotMatch(review, /manuelt/i);
        await click('Godkjenn og legg til', risk); await browser.waitFor(`${inspector}.dataset.batchStep==='3'`);
        assert.equal(await count(), 1);
      });

      await t.test('Masseendring: changing Material on a SJK C64 pipe shows and confirms the new Trykklasse SJEKK', async () => {
        await select([0]);
        await change(field, 'Material'); await mode('Sett verdi'); await change(value, 'PE100');
        await click('Forhåndsvis endringer'); await ready();
        assert.equal(await changed(), '1');
        // PE100 on VL also expects SDR: two new SJEKK, one of them the M06 Trykklasse consequence.
        assert.match(await browser.evaluate(`${inspector}.innerText`), /2 nye SJEKK/);
        await browser.evaluate(`(() => { const d=${inspector}.querySelector('[data-gmi-batch-details]'); d.open=true; d.querySelector('.gmi-batch-dataset-findings').open=true; })()`);
        const added = await browser.evaluate(`${inspector}.querySelector('[data-finding-group="Nye"]').innerText`);
        // Each dataset finding carries its dataset-wide group text (existing presentation): line 4 (PE100 C64) is in the same group.
        assert.match(added, /SJEKK \(ny\) · Ledning 1: 2 objekter har Trykklasse som C-klasse uten Material `SJK`: `C64` \(2\)/);
        await shot('m06-material-preview');
        await click('Legg til endringer'); await browser.waitFor(risk);
        const review = await browser.evaluate(`${risk}.innerText`);
        assert.doesNotMatch(review, /Ingen nye FEIL eller SJEKK/);
        assert.match(review, /SJEKK/);
        await click('Godkjenn og legg til', risk); await browser.waitFor(`${inspector}.dataset.batchStep==='3'`);
        assert.equal(await count(), 2);
      });

      await t.test('proposed Validator data and the GMI download follow the confirmed corrections', async () => {
        // The Validator keeps the dataset the user chose earlier (Original); choose «Foreslått» explicitly.
        await click('Åpne Validator', workspace); await browser.waitFor(`${dataset} && !${dataset}.querySelector('[value=proposed]').disabled`);
        await browser.evaluate(`(() => { const e=${dataset}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'proposed'); e.dispatchEvent(new Event('change',{bubbles:true})); })()`);
        await browser.waitFor(`${dataset}.value === 'proposed'`);
        await openPressureClass();
        const result = await browser.evaluate(`${resultPanel}.innerText`);
        assert.match(result, /2 objekter har Trykklasse som C-klasse uten Material `SJK`/);
        await click('Lukk feltinspektør', 'document');
        await click('Lukk Validator', 'document');
        await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');
        await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
        await browser.waitFor(workspace);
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
        assert.deepEqual(verifyCellChanges(loadGmiDocument(bytes), output, [
          { scope: 'line', sourceIndex: 5, field: 'Trykklasse', lexeme: '' },
          { scope: 'line', sourceIndex: 0, field: 'Material', lexeme: 'PE100' },
        ]).failures, [], 'only the confirmed cells differ; every C64 value is preserved byte for byte');
        await click('Lukk', dialog);
      });
      assert.deepEqual(new Uint8Array(await readFile(file)), new Uint8Array(bytes));
      assert.equal(browser.events.filter(event => event.method === 'Runtime.exceptionThrown').length, 0);
    } finally {
      await browser.close();
      if (path.dirname(path.resolve(directory)) !== path.resolve(tmpdir()) || !path.basename(directory).startsWith('gmi-m06-ui-')) throw new Error('Unsafe fixture path');
      await rm(directory, { recursive: true, force: true });
    }
  });
