// Batch 2 (U3a–U3d, U4, U5): module typography on the size tokens, the D12 workspace space, fixed wizard frames
// (identical box on every active step, including Pakke), the compact completion frame, Testmodus beside the view
// switcher without overlap, and screenshots at the four verification sizes (GMI_TIER_SCREENSHOT_DIR). Synthetic files.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { createWorkspaceFixtures } from './helpers/photoWorkspaceFixtures.mjs';
import { closePhotoSources, savePhotoSource, setPhotoFiles, sourceWizard, stagePhotoSource } from './helpers/photoSourceWorkflow.mjs';
import { createLayerWithPlacement, importDialog, waitForThumbnails } from './helpers/photoImportWizard.mjs';

const app = process.env.PHOTO_UI_URL;
const shots = process.env.GMI_TIER_SCREENSHOT_DIR;
const SIZES = [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440]];
const tier = (width, height) => width >= 1600 && height >= 860 ? 'large' : 'standard';
const FONT = {
  standard: { table: 10, caption: 11, compact: 12, body: 13, headingSm: 14, title: 18 },
  large: { table: 11, caption: 12, compact: 14, body: 15, headingSm: 16, title: 20 },
};
const SIDEBAR = { standard: 380, large: 440 };
const clamp = (min, preferred, max) => Math.min(Math.max(min, preferred), max);
const FRAME = {
  standard: { standard: [1120, 800], wide: [1440, 900], complete: 560 },
  large: { standard: [1280, 920], wide: [1600, 1040], complete: 640 },
};

async function capture(browser, name) {
  if (!shots) return;
  await mkdir(shots, { recursive: true });
  const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(shots, `${name}.png`), Buffer.from(data, 'base64'));
}
const settle = (browser) => browser.evaluate('new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
async function resize(browser, width, height) {
  await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  await settle(browser); await new Promise((resolve) => setTimeout(resolve, 300));
}
const rect = (browser, expression) => browser.evaluate(`(() => { const e = ${expression}; if (!e || !e.getClientRects().length) return null;
  const r = e.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) }; })()`);
const font = (browser, expression) => browser.evaluate(`(() => { const e = ${expression}; return e ? parseFloat(getComputedStyle(e).fontSize) : null; })()`);
const q = (selector) => `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find((e) => e.getClientRects().length)`;
const overlaps = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
const clickText = (browser, label) => browser.evaluate(`Array.from(document.querySelectorAll('button')).find((e) => e.innerText.trim() === ${JSON.stringify(label)} || e.getAttribute('aria-label') === ${JSON.stringify(label)}).click()`);
// The footer of a wizard stays inside the viewport and inside the dialog.
const footerReachable = (browser, dialog, footer) => browser.evaluate(`(() => { const d = ${dialog}, f = d.querySelector(${JSON.stringify(footer)});
  const a = d.getBoundingClientRect(), b = f.getBoundingClientRect(); return b.bottom <= a.bottom + 0.5 && a.bottom <= innerHeight + 0.5 && b.top >= a.top; })()`);
// 2026-12-03 (deliberate update, V19): Standard keeps 16px frame margins; Large uses 4 % (at least 24px across, 16px down).
const margins = (width, height) => tier(width, height) === 'large' ? [Math.max(24, width * 0.04), Math.max(16, height * 0.04)] : [16, 16];
function expectFrame(box, kind, width, height, label) {
  const [w, h] = FRAME[tier(width, height)][kind], [mx, my] = margins(width, height);
  assert(Math.abs(box.width - Math.min(w, width - 2 * mx)) < 1, `${label} width ${box.width} at ${width}x${height}`);
  assert(Math.abs(box.height - Math.min(h, height - 2 * my)) < 1, `${label} height ${box.height} at ${width}x${height}`);
}

test('Batch 2 tiers: module type, workspace space, wizard frames, completion frame, Testmodus; screenshots',
  { skip: !app || !chromePath, timeout: 600000 }, async () => {
    const fixtures = await createWorkspaceFixtures('gmi-size-tiers-b2-'), browser = await openTestChrome();
    try {
      await resize(browser, 1366, 768);
      await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
      await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        assert(await footerReachable(browser, 'document.querySelector("dialog.app-info-dialog, .app-info-dialog")', 'button[aria-label="Lukk Om appen"]') !== false);
        await capture(browser, `appinfo-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await browser.evaluate('document.querySelector(`button[aria-label="Lukk Om appen"]`).click()');

      // Import wizard (wide frame), first and second step: the frame does not move between steps.
      await clickText(browser, 'Bilder');
      await browser.waitFor(importDialog);
      await setPhotoFiles(browser, 'input[aria-label="Velg bildefiler"]', fixtures.photos.map((item) => item.file));
      await waitForThumbnails(browser);
      await browser.waitFor(`${importDialog}?.dataset.exifPending === "0"`, 60000);
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        expectFrame(await rect(browser, importDialog), 'wide', width, height, 'import wizard');
        assert(await footerReachable(browser, importDialog, '.photo-import-footer'), `import footer at ${width}x${height}`);
        await capture(browser, `import-wizard-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await createLayerWithPlacement(browser, 'exif');

      // Positioning wizard (standard frame) on Koblinger, then the compact completion frame after «Lagre endringer».
      await stagePhotoSource(browser, fixtures.gmi, 'gmi');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        expectFrame(await rect(browser, sourceWizard), 'standard', width, height, 'positioning wizard');
        assert(await footerReachable(browser, sourceWizard, '[data-positioning-footer]'), `positioning footer at ${width}x${height}`);
        const want = FONT[tier(width, height)];
        assert.equal(await font(browser, `${sourceWizard}.querySelector('#photo-positioning-title')`), want.title);
        assert.equal(await font(browser, `${sourceWizard}.querySelector('.photo-positioning-step')`), want.body);
        await capture(browser, `positioning-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await savePhotoSource(browser, 'gmi');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const box = await rect(browser, sourceWizard), limit = FRAME[tier(width, height)].complete;
        assert(Math.abs(box.width - Math.min(limit, width - 2 * margins(width, height)[0])) < 1, `completion width ${box.width} at ${width}x${height}`);
        assert(box.height <= Math.min(640, height - 64), `completion height ${box.height} at ${width}x${height}`);
        assert(box.height < 400, `a short receipt is content-sized (${box.height}px)`);
        assert(Math.abs((box.left + box.right) / 2 - width / 2) <= 1 && Math.abs((box.top + box.bottom) / 2 - height / 2) <= 1, `centred at ${width}x${height}`);
        assert(await footerReachable(browser, sourceWizard, '[data-positioning-footer]'));
        assert.equal(await browser.evaluate(`${sourceWizard}.querySelector('[data-positioning-close]').innerText.trim()`), 'Lukk');
        await capture(browser, `positioning-done-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await closePhotoSources(browser);
      await browser.waitFor('document.querySelectorAll(".photo-workspace-list li[data-photo-id]").length === 5');

      // FOTO workspace: inspector width (D12) and compact inspector type.
      await browser.evaluate(`document.querySelector('.photo-workspace-list li[data-photo-id] .photo-workspace-row').click()`);
      await browser.waitFor('document.querySelector(".photo-workspace-inspector .photo-inspector-section")');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const t = tier(width, height), want = FONT[t];
        const inspector = await rect(browser, 'document.querySelector(".photo-workspace-inspector")');
        const fotoWant = t === 'large' ? clamp(400, width * 0.3, 680) : clamp(380, width * 0.3, 560);
        assert(Math.abs(inspector.width - fotoWant) <= 1, `FOTO inspector ${inspector.width} (want ${fotoWant}) at ${width}x${height}`);
        assert.equal(await font(browser, 'document.querySelector(".photo-workspace-inspector .photo-inspector-section")'), want.compact);
        assert.equal(await font(browser, 'document.querySelector(".photo-workspace-collection")'), want.compact);
        await capture(browser, `foto-${width}x${height}`);
      }
      await resize(browser, 1366, 768);
      await browser.evaluate(`document.querySelector('[data-workspace-close="photo"]').click()`);
      await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
      await browser.evaluate(`Array.from(document.querySelectorAll('button')).find(e=>e.innerText.trim()==='Legg til fil' || e.innerText.trim()==='Åpne fil').click()`);
      await browser.waitFor('document.querySelector("input[type=file]")');
      await setPhotoFiles(browser, 'input[type=file]', [fixtures.gmi]);
      await browser.waitFor('document.querySelector("[data-gmi-edit-action]")');

      // Main view: the default sidebar follows the tier; Testmodus never overlaps the view switcher.
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const t = tier(width, height);
        assert.equal((await rect(browser, 'document.querySelector("[data-app-sidebar]")')).width, SIDEBAR[t], `sidebar at ${width}x${height}`);
        const switcher = await rect(browser, q('[role=toolbar][aria-label="Kartverktøy"] .left-1\\/2 > *'));
        const right = await rect(browser, q('[role=toolbar][aria-label="Kartverktøy"] .absolute.right-0'));
        assert(switcher && right && !overlaps(switcher, right), `toolbar clusters overlap at ${width}x${height}: ${JSON.stringify([switcher, right])}`);
        const inline = await browser.evaluate(`Boolean(${q('[role=toolbar][aria-label="Kartverktøy"] .absolute.right-0')}.innerText.includes('Testmodus'))`);
        assert.equal(inline, width - SIDEBAR[t] >= 1600, `Testmodus inline only on a wide pane at ${width}x${height}`);
        await capture(browser, `main-${width}x${height}`);
      }

      // Rettinger: inspector width (D12), compact inspector type, Data Table text on the table step with 28px rows.
      await resize(browser, 1366, 768);
      await browser.evaluate('document.querySelector("[data-gmi-edit-action]").click()');
      await browser.waitFor(`document.querySelector('.gmi-edit-workspace [data-gmi-edit-status]')?.innerText === 'Redigerbar'`);
      const tableRow = `Array.from(document.querySelectorAll('[role=grid] [role=row]')).find((e) => Number(e.getAttribute('aria-rowindex')) > 1 && e.getClientRects().length)`;
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        const t = tier(width, height), want = FONT[t];
        const inspector = await rect(browser, 'document.querySelector(".gmi-edit-inspector")');
        const editWant = t === 'large' ? clamp(400, width * 0.3, 680) : clamp(380, width * 0.32, 600);
        if (inspector) assert(Math.abs(inspector.width - editWant) <= 1, `Rettinger inspector ${inspector.width} (want ${editWant}) at ${width}x${height}`);
        assert.equal(await font(browser, 'document.querySelector(".gmi-edit-workspace")'), want.compact);
        if (await browser.evaluate(`Boolean(${tableRow})`)) {
          assert.equal((await rect(browser, tableRow)).height, 28, `Data Table row stays 28px at ${width}x${height}`);
          // V03 (2026-12-03, operator decision): Data Table cells and headings stay 10px on both tiers.
          assert.equal(await font(browser, `${tableRow}.querySelector('[role=gridcell][data-column-label]')`), 10, `Data Table cell text at ${width}x${height}`);
        }
        await capture(browser, `rettinger-${width}x${height}`);
      }

      // Delivery wizard (standard frame): one box on every step, Pakke included.
      await resize(browser, 1366, 768);
      await browser.evaluate(`document.querySelector('.gmi-edit-download').click()`);
      const wizard = 'document.querySelector("dialog.delivery-wizard[open]")';
      await browser.waitFor(wizard);
      const boxes = {};
      const measureStep = async (step) => {
        for (const [width, height] of SIZES) {
          await resize(browser, width, height);
          const box = await rect(browser, wizard);
          expectFrame(box, 'standard', width, height, `delivery wizard (${step})`);
          assert(await footerReachable(browser, wizard, '[data-export-footer]'), `delivery footer (${step}) at ${width}x${height}`);
          (boxes[`${width}x${height}`] ||= []).push(JSON.stringify(box));
          await capture(browser, `delivery-${step}-${width}x${height}`);
        }
        await resize(browser, 1366, 768);
      };
      await measureStep('content');
      await browser.waitFor(`!${wizard}.querySelector('[data-export-advance]')?.disabled`, 30000);
      await browser.evaluate(`${wizard}.querySelector('[data-export-advance]').click()`);
      await browser.waitFor(`${wizard}.dataset.deliveryStep === 'review' && !${wizard}.querySelector('[data-export-next]')?.disabled`, 60000);
      await measureStep('review');
      await browser.evaluate(`${wizard}.querySelector('[data-export-next]').click()`);
      await browser.waitFor(`${wizard}.dataset.deliveryStep === 'package'`, 30000);
      await measureStep('package');
      for (const [size, list] of Object.entries(boxes)) assert.equal(new Set(list).size, 1, `delivery wizard box is identical on every step at ${size}: ${list}`);
      await browser.evaluate(`${wizard}.querySelector('[data-export-cancel]').click()`);
      await browser.waitFor(`!${wizard}`);

      // Validator: rule list and field detail on the tier.
      await browser.evaluate(`document.querySelector('[data-workspace-close="rettinger"]').click()`);
      await browser.waitFor('!document.querySelector(".gmi-edit-workspace")');
      await browser.evaluate(`Array.from(document.querySelectorAll('[data-gmi-edit-action]'))[0].click()`);
      await browser.waitFor(`document.querySelector('[aria-label="Full kontroll av endringer"]')`);
      await clickText(browser, 'Åpne Validator');
      await browser.waitFor('document.querySelector(\'[aria-label="Lukk Validator"]\')');
      for (const [width, height] of SIZES) {
        await resize(browser, width, height);
        await capture(browser, `validator-${width}x${height}`);
      }
    } finally { await browser.close(); await fixtures.cleanup(); }
  });
