// Batch 1 (U1/U2/U6): computed sizes of the token-based recipes on both size tiers, one height per control row,
// no overlap in the map control stack, and screenshots for operator review (GMI_TIER_SCREENSHOT_DIR).
// Standard must equal the accepted laptop values; Large applies the approved D3 values. Synthetic files only.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { createWorkspaceFixtures, openWorkspace } from './helpers/photoWorkspaceFixtures.mjs';
import { setPhotoFiles } from './helpers/photoSourceWorkflow.mjs';
import { commandBar, enterEditMode } from './helpers/photoWorkspace.mjs';

const app = process.env.PHOTO_UI_URL;
const shots = process.env.GMI_TIER_SCREENSHOT_DIR;
const SIZES = [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440]];
const EXPECTED = {
  standard: { control: 32, map: 36, layerCard: 22, services: 30, compact: 28, footer: 40, closeIcon: 18, tooltipFont: '12px' },
  large: { control: 36, map: 40, layerCard: 26, services: 34, compact: 32, footer: 44, closeIcon: 20, tooltipFont: '14px' },
};
const tier = (width, height) => width >= 1600 && height >= 860 ? 'large' : 'standard';

async function capture(browser, name) {
  if (!shots) return;
  await mkdir(shots, { recursive: true });
  const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(shots, `${name}.png`), Buffer.from(data, 'base64'));
}

const box = (browser, selector) => browser.evaluate(`(() => { const e = Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find((item) => item.getClientRects().length);
  if (!e) return null; const r = e.getBoundingClientRect(), svg = e.querySelector('svg'); return { width: Math.round(r.width * 10) / 10, height: Math.round(r.height * 10) / 10,
  left: r.left, top: r.top, right: r.right, bottom: r.bottom, icon: svg ? Math.round(svg.getBoundingClientRect().width * 10) / 10 : null }; })()`);
const settle = (browser) => browser.evaluate('new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
async function resize(browser, width, height) {
  await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await settle(browser); await new Promise((resolve) => setTimeout(resolve, 250));
}
const overlaps = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const clickButton = (browser, label) => browser.evaluate(`Array.from(document.querySelectorAll('button')).find((e) => e.getAttribute('aria-label') === ${JSON.stringify(label)} || e.innerText.trim() === ${JSON.stringify(label)}).click()`);

test('size tiers: token recipes, one row height, map stack without overlap; screenshots at four sizes',
  { skip: !app || !chromePath, timeout: 300000 }, async () => {
    const fixtures = await createWorkspaceFixtures('gmi-size-tiers-'), browser = await openTestChrome();
    try {
      await openWorkspace(browser, app, fixtures, { width: 1366, height: 768 });
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const want = EXPECTED[tier(width, height)];
        const close = await box(browser, '[data-workspace-close="photo"]');
        assert.deepEqual([close.width, close.height, close.icon], [want.control, want.control, want.closeIcon], `FOTO close at ${width}x${height}`);
        assert.equal((await box(browser, '.gmi-map-toolbar-icon-button')).height, want.map, `map toolbar at ${width}x${height}`);
        await capture(browser, `foto-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await enterEditMode(browser);
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const want = EXPECTED[tier(width, height)];
        const row = await browser.evaluate(`(() => { const row = ${commandBar}.querySelector('[role=toolbar]');
          return { heights: [...new Set(Array.from(row.querySelectorAll('button')).filter((b) => b.getClientRects().length).map((b) => Math.round(b.getBoundingClientRect().height)))],
            text: Array.from(row.querySelectorAll('.gmi-history-button')).map((b) => b.innerText.trim()), wraps: row.getBoundingClientRect().height > 2.2 * row.querySelector('button').getBoundingClientRect().height }; })()`);
        assert.deepEqual(row.text, ['Angre', 'Gjør om']);
        assert.deepEqual(row.heights, [want.control], `one FOTO command row height at ${width}x${height}`);
        await capture(browser, `foto-edit-${width}x${height}`);
      }
      await clickButton(browser, 'Avslutt redigering');
      await browser.waitFor(`!${commandBar}`);
      await browser.evaluate(`document.querySelector('[data-workspace-close="photo"]').click()`);
      await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
      await browser.evaluate(`Array.from(document.querySelectorAll('button')).find(e=>e.innerText.trim()==='Legg til fil' || e.innerText.trim()==='Åpne fil').click()`);
      await browser.waitFor('document.querySelector("input[type=file]")');
      await setPhotoFiles(browser, 'input[type=file]', [fixtures.gmi]);
      await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const want = EXPECTED[tier(width, height)];
        assert.equal((await box(browser, '.layer-card-icon-button')).height, want.layerCard, `layer card action at ${width}x${height}`);
        assert.equal((await box(browser, '.gmi-map-services-trigger')).height, want.services, `Karttjenester at ${width}x${height}`);
        const stack = await Promise.all(['.leaflet-control-zoom', '[aria-label="Måleverktøy - Mål avstander på kartet"]', '[aria-label="Lagmarkering"]', '.gmi-street-view-button']
          .map((selector) => box(browser, selector)));
        assert(stack.every(Boolean), `map stack rendered at ${width}x${height}`);
        assert.equal(stack[1].height, want.map);
        for (let i = 0; i < stack.length; i++) for (let j = i + 1; j < stack.length; j++)
          assert(!overlaps(stack[i], stack[j]), `map controls ${i} and ${j} overlap at ${width}x${height}: ${JSON.stringify([stack[i], stack[j]])}`);
        const toolbar = await browser.evaluate(`[...new Set(Array.from(document.querySelectorAll('[role=toolbar][aria-label="Kartverktøy"] .absolute.right-0 > button')).filter((b) => b.getClientRects().length).map((b) => Math.round(b.getBoundingClientRect().height)))]`);
        assert.deepEqual(toolbar, [want.map], `one map toolbar row height at ${width}x${height}`);
        await capture(browser, `main-${width}x${height}`);
      }
      // Tooltip type follows the tier (keyboard focus shows it immediately).
      for (const [width, height] of [[1366, 768], [2560, 1440]]) {
        await resize(browser, width, height);
        await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
        await browser.evaluate(`document.querySelector('[aria-label="Lagmarkering"]').focus()`);
        await browser.waitFor('document.querySelector(".photo-icon-tooltip")');
        assert.equal(await browser.evaluate('getComputedStyle(document.querySelector(".photo-icon-tooltip")).fontSize'), EXPECTED[tier(width, height)].tooltipFont);
        await browser.evaluate('document.activeElement.blur()');
      }
      await resize(browser, 1366, 768);
      await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
      await browser.waitFor(`document.querySelector('.gmi-edit-workspace [data-gmi-edit-status]')?.innerText === 'Redigerbar'`);
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const want = EXPECTED[tier(width, height)];
        const footer = await browser.evaluate(`(() => { const f = document.querySelector('.gmi-edit-footer'), r = f.getBoundingClientRect();
          return { history: Array.from(f.querySelectorAll('.gmi-history-button')).map((b) => [b.innerText.trim(), b.getAttribute('aria-label'), Math.round(b.getBoundingClientRect().height), b.getAttribute('aria-disabled')]),
            inside: Array.from(f.querySelectorAll('button')).every((b) => { const x = b.getBoundingClientRect(); return x.left >= r.left && x.right <= r.right && x.bottom <= innerHeight; }),
            rows: new Set(Array.from(f.querySelectorAll('.gmi-history-button')).map((b) => Math.round(b.getBoundingClientRect().top))).size }; })()`);
        assert.deepEqual(footer.history, [['Angre', 'Angre siste retting', want.compact, 'true'], ['Gjør om', 'Gjør om retting', want.compact, 'true']]);
        assert(footer.inside, `Rettinger footer fits at ${width}x${height}`);
        assert.equal(footer.rows, 1, 'history buttons share one row');
        assert.equal((await box(browser, '[data-workspace-close="rettinger"]')).height, want.control);
        await capture(browser, `rettinger-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await browser.evaluate(`document.querySelector('.gmi-edit-download').click()`);
      await browser.waitFor('document.querySelector("dialog.delivery-wizard[open]")');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const want = EXPECTED[tier(width, height)];
        const heights = await browser.evaluate(`[...new Set(Array.from(document.querySelectorAll('dialog.delivery-wizard[open] [data-export-footer] button')).filter((b) => b.getClientRects().length).map((b) => Math.round(b.getBoundingClientRect().height)))]`);
        assert.deepEqual(heights, [want.footer], `wizard footer at ${width}x${height}`);
        await capture(browser, `delivery-wizard-${width}x${height}`);
      }
      await browser.evaluate(`document.querySelector('dialog.delivery-wizard[open] [data-export-cancel]').click()`);
      await browser.waitFor('!document.querySelector("dialog.delivery-wizard[open]")');
      await browser.evaluate(`document.querySelector('[data-workspace-close="rettinger"]').click()`);
      await browser.waitFor('!document.querySelector(".gmi-edit-workspace")');
      await browser.evaluate(`Array.from(document.querySelectorAll('[data-gmi-edit-action]'))[0].click()`);
      await browser.waitFor(`document.querySelector('[aria-label="Full kontroll av endringer"]')`);
      await browser.evaluate(`Array.from(document.querySelectorAll('button')).find(e=>e.innerText.trim()==='Åpne Validator').click()`);
      await browser.waitFor('document.querySelector(\'[aria-label="Lukk Validator"]\')');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        assert.equal((await box(browser, '[aria-label="Lukk Validator"]')).height, EXPECTED[tier(width, height)].control);
        await capture(browser, `validator-${width}x${height}`);
      }
    } finally { await browser.close(); await fixtures.cleanup(); }
  });
