import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { gmiFieldBatchFixture } from './helpers/gmiFieldBatchFixture.mjs';
import { assertTableRowFill } from './helpers/layerTableStateAssertions.mjs';
import { clickSourceControl, setPhotoFiles } from './helpers/photoSourceWorkflow.mjs';

const app = process.env.PHOTO_UI_URL;
const grid = 'document.querySelector("[role=grid]")';
const bar = 'document.querySelector("[data-gmi-selection-bar]")';
const batch = 'document.querySelector("[data-gmi-batch-inspector]")';
const row = (index) => `${grid}.querySelector('[data-table-row="${index}"]')`;
const box = (index) => `${row(index)}.querySelector('input[type=checkbox]')`;
const activeRow = `${grid}.querySelector('[aria-current=true]')?.dataset.tableRow ?? null`;
const linePaths = 'document.querySelectorAll(".leaflet-overlay-pane path")';
const mapHighlight = 'document.querySelectorAll(\'.leaflet-overlay-pane path[stroke="#00FFFF" i]\').length';

for (const [width, height] of [[1280, 720], [1366, 768]]) {
  test(`S2 follow-up production ${width}x${height}: active rows, selection fills, and batch highlight lifetime`,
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
      const activate = (index) => browser.evaluate(`${row(index)}.click()`);
      const fill = (index, selected, active) => assertTableRowFill(browser, row(index), { selected, active, hover: false });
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
        const extraFields = Array.from({ length: 24 }, (_, index) => `Syntetisk felt ${index + 1}`);
        const lineFields = ['Tema', 'Material', 'Merknad', 'SDR', 'Trykklasse', 'Ringstivhet', 'Dimensjon', 'Rørform', 'VertikalDimensjon', ...extraFields];
        const line = ['VL', 'PE', '', '', '', '', '160', 'R', '', ...extraFields.map(() => 'Syntetisk verdi')];
        const lines = Array.from({ length: 5 }, (_, index) => index === 4 ? line : line.with(2, 'Syntetisk merknad'));
        await writeFile(file, gmiFieldBatchFixture({ points: [], lineFields, lines }));
        await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear(); window.confirm=()=>true;' });
        await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
        await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
        await click('Lukk Om appen');
        await setPhotoFiles(browser, 'input[type=file]', [file]);
        const edit = 'document.querySelector("[data-gmi-edit-action]")';
        await browser.waitFor(edit);
        await browser.evaluate('document.querySelector(\'[title="Synthetic S2.gmi"]\').click()');
        await browser.waitFor('document.querySelector(\'button[aria-label="Åpne datatabell"]\')');
        await click('Åpne datatabell');
        const table = 'document.querySelector("[data-table-geometry]")';
        await browser.waitFor(table);
        await click('Ledninger', table);
        await browser.waitFor(row(2));
        await browser.waitFor(`${linePaths}.length === 5`);
        const point = await browser.evaluate(`(() => {
          const cell = ${row(2)}.querySelector('[data-column-label]');
          const { left, width, top, height } = cell.getBoundingClientRect();
          const x = left + width / 2, y = top + height / 2;
          return { x, y, reachable: cell.contains(document.elementFromPoint(x, y)) };
        })()`);
        assert(point.reachable, 'an ordinary table cell is reachable with the pointer');
        await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
        for (const expected of ['2', null]) {
          await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
          await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
          await assertHighlight(expected, 'the ordinary table toggles even while the pointer stays on the row');
        }
        await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
        await click('Lukk datatabell');
        await browser.evaluate(`${edit}.click()`);
        await browser.waitFor(box(0));
        await browser.evaluate(`${box(0)}.click()`);
        await browser.evaluate(`${box(1)}.click()`);
        const controlsShareRow = await browser.evaluate(`(() => {
          const controls = ${bar}.querySelectorAll('button');
          const range = [...controls].map(button => {
            const box = button.getBoundingClientRect();
            return box.top + box.height / 2;
          });
          return Math.max(...range) - Math.min(...range) <= 2;
        })()`);
        assert(controlsShareRow, 'selection actions fit on one row at both laptop widths');
        await openBatch();
        assert.equal(await browser.evaluate(`Boolean(${batch}.querySelector('[data-gmi-object-detail]'))`), false);
        const stickyLeft = () => browser.evaluate(`${row(0)}.firstElementChild.getBoundingClientRect().left`);
        const initialLeft = await stickyLeft();
        await browser.evaluate(`${grid}.scrollLeft = ${grid}.scrollWidth`);
        assert(await browser.evaluate(`${grid}.scrollLeft > 200`), 'horizontal scroll exposes the sticky-cell state');
        assert.equal(await stickyLeft(), initialLeft);
        await fill(0, true, false);
        await fill(4, false, false);
        await activate(4);
        await assertHighlight('4', 'an unchecked row can become active');
        await fill(4, false, true);
        const contrast = await browser.evaluate(`(() => {
          const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
          const luminance = (color) => {
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map(value => {
              const channel = value / 255;
              return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
            });
            return .2126 * r + .7152 * g + .0722 * b;
          };
          const active = luminance(getComputedStyle(${row(4)}.firstElementChild).backgroundColor);
          const selected = luminance(getComputedStyle(${row(0)}.firstElementChild).backgroundColor);
          const missing = luminance(getComputedStyle(${row(4)}.querySelector('[data-column-label="Merknad"] .italic')).color);
          const probe = document.createElement('span');
          probe.style.color = 'var(--gmi-text-subtle)';
          ${row(0)}.append(probe);
          const subtleSelected = luminance(getComputedStyle(probe).color);
          probe.remove();
          return { active, selected, missingText: (active + .05) / (missing + .05), selectedText: (selected + .05) / (subtleSelected + .05) };
        })()`);
        assert(contrast.active < contrast.selected, 'the active fill is darker than the selection fill');
        assert(contrast.missingText >= 4.5, 'missing-value text keeps sufficient contrast on the active fill');
        assert(contrast.selectedText >= 4.5, 'subtle text keeps sufficient contrast on a checked row');
        console.log(`Row contrast at ${width}×${height}: active ${contrast.missingText.toFixed(2)}:1, checked ${contrast.selectedText.toFixed(2)}:1`);
        await browser.evaluate(`${box(4)}.click()`);
        await assertSelection([0, 1, 4]);
        await fill(4, true, true);
        await browser.evaluate(`${box(4)}.click()`);
        await assertSelection([0, 1]);
        await assertHighlight('4', 'checkbox changes do not toggle the active row');
        await browser.evaluate(`${row(4)}.scrollIntoView({ block: 'nearest', inline: 'nearest' })`);
        await screenshot('active-unchecked');
        await activate(4);
        await assertHighlight(null, 'clicking the active unchecked row restores its neutral fill');
        await fill(4, false, false);

        await activate(0);
        await assertHighlight('0', 'a checked row can become active');
        await fill(0, true, true);
        await browser.evaluate(`${grid}.scrollTop = 0`);
        await screenshot('active-checked');
        await activate(0);
        await assertHighlight(null, 'clicking the active checked row keeps it selected');
        await fill(0, true, false);
        await activate(4);
        await activate(0);
        await assertHighlight('0', 'clicking another row transfers the active object');
        await fill(4, false, false);
        await fill(0, true, true);
        await assertSelection([0, 1]);

        await browser.evaluate(`${grid}.focus()`);
        for (const [modifiers, expected] of [[8, '0'], [0, null], [0, '0']]) {
          await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers });
          await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers });
          await assertHighlight(expected, 'Enter toggles the row while Shift+Enter leaves activation alone');
        }
        await closeBatch();
        await assertHighlight(null, 'closing the batch directly releases its active row');
        await assertSelection([0, 1]);
        await screenshot('closed');

        await openBatch();
        await activate(4);
        await assertHighlight('4', 'the batch owns the latest row activation');
        await click('Zoom til', row(0));
        await assertHighlight('0', 'zoom independently makes the other row active');
        await closeBatch();
        await assertHighlight('0', 'closing preserves the newer table and map highlight');
        await assertSelection([0, 1]);
        await browser.evaluate(`document.querySelector('.leaflet-container').dispatchEvent(new MouseEvent('click', { bubbles: true }))`);
        await assertHighlight(null, 'an empty map click still clears the active object');
        await assertSelection([0, 1]);
      } finally {
        await browser.close();
        await rm(directory, { recursive: true, force: true });
      }
    });
}
