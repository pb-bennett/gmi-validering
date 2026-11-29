import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gmiFieldBatchFixture } from './helpers/gmiFieldBatchFixture.mjs';
import { clickSourceControl, setPhotoFiles } from './helpers/photoSourceWorkflow.mjs';

const app = process.env.PHOTO_UI_URL;
const grid = 'document.querySelector("[role=grid]")';
const bar = 'document.querySelector("[data-gmi-selection-bar]")';
const batch = 'document.querySelector("[data-gmi-batch-inspector]")';
const detail = `${batch}?.querySelector('[data-gmi-object-detail]')`;
const row = (index) => `${grid}.querySelector('[data-table-row="${index}"]')`;
const box = (index) => `${row(index)}.querySelector('input[type=checkbox]')`;
const activeRow = `${grid}.querySelector('[aria-current=true]')?.dataset.tableRow ?? null`;
const linePaths = 'document.querySelectorAll(".leaflet-overlay-pane path")';
const mapHighlight = 'document.querySelectorAll(\'.leaflet-overlay-pane path[stroke="#00FFFF" i]\').length';

for (const [width, height] of [[1280, 720], [1366, 768]]) {
  test(`S2 production ${width}x${height}: batch inspection releases its table and map highlight`,
    { skip: !app || !chromePath, timeout: 60000 }, async () => {
      const directory = await mkdtemp(path.join(tmpdir(), 'gmi-s2-ui-'));
      const file = path.join(directory, 'Synthetic S2.gmi');
      const browser = await openTestChrome();
      const click = (label, scope = 'document') => clickSourceControl(browser, label, scope);
      const assertSelection = async (indices) => {
        const selection = await browser.evaluate(`({
          count: ${bar}.querySelector('[role=status] strong').textContent,
          checked: [...${grid}.querySelectorAll('[data-table-row] input:checked')].map(input => Number(input.closest('[data-table-row]').dataset.tableRow)),
          selected: [...${grid}.querySelectorAll('[data-table-row][aria-selected=true]')].map(row => Number(row.dataset.tableRow)),
        })`);
        assert.deepEqual(selection, { count: String(indices.length), checked: indices, selected: indices });
      };
      const assertHighlight = async (index, message) => {
        assert.equal(await browser.evaluate(activeRow), index, message);
        await browser.waitFor(`${mapHighlight} === ${index === null ? 0 : 1}`);
      };
      const openBatch = async () => {
        await click('Rediger valgte (2)', bar);
        await browser.waitFor(batch);
        await click('Filtrert visning', bar);
        await browser.waitFor(row(4));
      };
      const inspect = async () => {
        await browser.evaluate(`${row(4)}.click()`);
        await browser.waitFor(`${detail}?.querySelector('summary')?.innerText.includes('Ledning 5')`);
        await assertHighlight('4', 'opening details makes the inspected row active');
      };
      const closeDetails = async () => {
        await click('Lukk objektdetaljer', batch);
        await browser.waitFor(`!(${detail})`);
      };
      const closeBatch = async () => {
        await browser.evaluate(`${batch}.querySelector('[data-gmi-batch-cancel]').click()`);
        await browser.waitFor(`!${batch}`);
      };
      const screenshot = async (name) => {
        const shots = process.env.GMI_EDIT_SCREENSHOT_DIR;
        if (!shots) return;
        await mkdir(shots, { recursive: true });
        const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(path.join(shots, `s2-${name}-${width}x${height}.png`), Buffer.from(data, 'base64'));
      };

      try {
        await writeFile(file, gmiFieldBatchFixture({ points: [], lines: Array.from({ length: 5 }, () => ['VL', 'PE', '', '', '', '', '160', 'R', '']) }));
        await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); window.confirm=()=>true;' });
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
        await browser.waitFor('document.querySelector("button[aria-label=Lukk]")');
        await click('Lukk');
        await setPhotoFiles(browser, 'input[type=file]', [file]);
        const edit = 'document.querySelector("[data-gmi-edit-action]")';
        await browser.waitFor(edit);
        await browser.evaluate(`${edit}.click()`);
        await browser.waitFor(box(0));
        await browser.waitFor(`${linePaths}.length === 5`);
        await browser.evaluate(`${box(0)}.click()`);
        await browser.evaluate(`${box(1)}.click()`);
        await openBatch();
        await inspect();
        await browser.evaluate(`${box(4)}.click()`);
        await assertSelection([0, 1, 4]);
        await browser.evaluate(`${box(4)}.click()`);
        await assertSelection([0, 1]);
        await assertHighlight('4', 'unchecked row stays active while details are open');
        await screenshot('inspecting');
        await closeDetails();
        await assertHighlight(null, 'closing details releases their active row');
        await assertSelection([0, 1]);
        await closeBatch();
        await assertHighlight(null, 'closing the batch keeps the row clear');
        await assertSelection([0, 1]);
        await screenshot('closed');

        await openBatch();
        await inspect();
        await closeBatch();
        await assertHighlight(null, 'closing the batch directly releases its active row');
        await assertSelection([0, 1]);

        await openBatch();
        for (const close of [closeDetails, closeBatch]) {
          await inspect();
          await click('Zoom til', row(0));
          assert.match(await browser.evaluate(`${detail}.querySelector('summary').innerText`), /Ledning 5/);
          await assertHighlight('0', 'zoom made the other row active without changing the inspection');
          await close();
          await assertHighlight('0', 'closing preserves the newer table and map highlight');
          await assertSelection([0, 1]);
        }
        await browser.evaluate(`document.querySelector('.leaflet-container').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
        await assertHighlight(null, 'an empty map click still clears the active object');
        await assertSelection([0, 1]);
      } finally {
        await browser.close();
        await rm(directory, { recursive: true, force: true });
      }
    });
}
