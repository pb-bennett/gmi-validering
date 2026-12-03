import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parse } from 'exifr/dist/full.esm.mjs';
import { strFromU8 } from 'fflate';
import { chromePath, openTestChrome } from './helpers/chromeHarness.mjs';
import { completionGmlText } from './helpers/photoCompletionFixtures.mjs';
import { assertGeminiConventions } from './helpers/geminiPhotoConventions.mjs';
import { exportedTimes } from './helpers/photoEvidenceFixtures.mjs';
import { gmiFile } from './helpers/gmiPhotoFixtures.mjs';
import { buildPreview, canAdvance, closeExport, downloadZip, exportDialog, openExport, selectedFormat } from './helpers/photoExportWizard.mjs';
import { gpsJpeg } from './helpers/photoGpsFixtures.mjs';
import { addImportFiles, chooseImportPlacement, clickImport, createLayerWithoutPlacement, importDialog, retainGmlInWorkspace, waitForThumbnails } from './helpers/photoImportWizard.mjs';
import { applyPhotoSourcePositions, clickSourceControl, savePhotoSource, stagePhotoSource } from './helpers/photoSourceWorkflow.mjs';
import { KEYS, commandBar, elementCentre, enterEditMode, openTool, pressKey, rotateSelected } from './helpers/photoWorkspace.mjs';
import { confirmSessionReset } from './helpers/sessionReset.mjs';

// Fullfør opplysninger in the real app: File objects, chunked exifr, the browser XML parser, native dialogs and real input.
const app = process.env.PHOTO_UI_URL, corpus = process.env.PHOTO_GML_FIXTURE;
const hub = 'document.querySelector(".photo-completion-dialog[open]")';
const nested = 'document.querySelector(".photo-metadata-dialog[open]")';
const panel = (key) => `${hub}?.querySelector('[data-completion-panel="${key}"]')`;
const rowOf = (name, scope = hub) => `Array.from(${scope}.querySelectorAll('[data-completion-row]')).find((item) => item.querySelector('.photo-completion-filename')?.innerText.includes(${JSON.stringify(name)}))`;
const taskButton = (key) => `${hub}.querySelector('[data-task="${key}"]')`;

async function openApp(browser, { width = 1680, height = 900 } = {}) {
  await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await browser.send('Page.navigate', { url: `${app}?testmodus=1` });
  await browser.waitFor('document.querySelector(`button[aria-label="Lukk Om appen"]`)');
  await browser.evaluate('document.querySelector(`button[aria-label="Lukk Om appen"]`).click()');
}
const screenshot = async (browser, name) => {
  if (!process.env.PHOTO_SCREENSHOT_DIR) return;
  await mkdir(process.env.PHOTO_SCREENSHOT_DIR, { recursive: true });
  const { data } = await browser.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(process.env.PHOTO_SCREENSHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
};
const setValue = (browser, selector, value) => browser.evaluate(`(() => { const element = ${selector};
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
  element.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const setSelect = (browser, selector, value) => browser.evaluate(`(() => { const element = ${selector};
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
  element.dispatchEvent(new Event('change', { bubbles: true })); })()`);
// A trusted click: it counts as user activation, which native dialog close handling depends on.
const realClick = async (browser, expression) => {
  await browser.evaluate(`(${expression}).scrollIntoView({ block: 'center' })`);
  const { x, y } = await elementCentre(browser, expression);
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', buttons: 0 });
  await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
};
const openHub = async (browser) => { await openTool(browser, 'Fullfør opplysninger…'); await browser.waitFor(hub); };
const showTask = async (browser, key) => { await browser.evaluate(`${taskButton(key)}.click()`); await browser.waitFor(panel(key)); };
const closeHub = async (browser) => { await browser.evaluate(`${hub}.querySelector('.photo-import-footer .gmi-primary-control').click()`); await browser.waitFor(`!${hub}`); };
const outstanding = (browser, key) => browser.evaluate(`${taskButton(key)}.querySelector('.photo-completion-task-count')?.dataset.outstanding ?? (${taskButton(key)}.querySelector('.photo-completion-task-done') ? 'done' : null)`);
const panelText = (browser, key) => browser.evaluate(`${panel(key)}.textContent`);
const statusLine = (browser) => browser.evaluate(`${hub}.querySelector('[data-completion-status]').innerText`);
const message = (browser) => browser.evaluate(`${hub}.querySelector('.photo-import-footer [role=status]').innerText`);
const buttonLabels = (browser, scope) => browser.evaluate(`Array.from(${scope}.querySelectorAll('button')).map((item) => item.innerText.trim())`);
const expand = (browser, expression) => browser.evaluate(`(() => { const element = ${expression}; element.open = true; })()`);
const countOf = (browser, key, count) => browser.evaluate(`${panel(key)}.querySelector('[data-count="${count}"] dd')?.innerText ?? '0'`);
const rowText = (browser, name) => browser.evaluate(`${rowOf(name)}.textContent`);
const openGroup = (browser, key, group) => expand(browser, `${panel(key)}.querySelector('[data-group="${group}"]')`);

// Each file exercises one state. "unplaced" has no GML feature, so it stays unplaced. Times: match, conflict and heading
// have a complete one, minute has none with seconds and blank has none. Directions: match, conflict and heading come from
// GML, and heading's EXIF value differs from it; minute and blank get the default.
const FILES = {
  'match.jpg': { captureTime: '2026:05:12 14:33:02', subsecond: '012' },
  'conflict.jpg': { captureTime: '2026:05:12 14:33:02' },
  'minute.jpg': {},
  'heading.jpg': { captureTime: '2026:05:12 15:00:10', direction: 45, directionRef: 'T', artist: 'Kari Nordmann' },
  'blank.jpg': {},
  'unplaced.jpg': { captureTime: '2026:05:12 16:00:00' },
};
const FEATURES = [
  { name: 'match.jpg', time: '2026-05-12T14:33:02', direction: '0' },
  { name: 'conflict.jpg', time: '2026-05-12T14:40:00', direction: '90.5' },
  { name: 'minute.jpg', time: '2026-05-12T14:33' },
  { name: 'heading.jpg', direction: '0' },
  { name: 'blank.jpg' },
];

async function buildLayer(browser, directory, { hold = false } = {}) {
  const paths = await Promise.all(Object.entries(FILES).map(async ([name, options]) => {
    const file = path.join(directory, name);
    await writeFile(file, gpsJpeg({ noLocation: true, ...options }));
    return file;
  }));
  const gml = path.join(directory, 'kilde.gml');
  await writeFile(gml, completionGmlText(FEATURES));
  await clickSourceControl(browser, 'Bilder', 'document');
  await browser.waitFor(importDialog);
  if (hold) await browser.evaluate(`(() => { const read = FileReader.prototype.readAsArrayBuffer; window.__heldReads = [];
    FileReader.prototype.readAsArrayBuffer = function (blob) { if (window.__heldReads) window.__heldReads.push(() => read.call(this, blob)); else read.call(this, blob); }; })()`);
  await addImportFiles(browser, paths);
  if (hold) {
    await waitForThumbnails(browser);
    await clickImport(browser, 'Neste');
    await browser.evaluate(`${importDialog}.querySelector('input[name="import-placement"][value="none"]').click()`);
    await clickImport(browser, await browser.evaluate(`${importDialog}.querySelector('.photo-import-footer .gmi-primary-control').textContent`));
    await browser.waitFor('!document.querySelector(".photo-collection-dialog[open]") && document.querySelector(".photo-workspace-shell")');
  } else await createLayerWithoutPlacement(browser);
  await retainGmlInWorkspace(browser, gml);
  await applyPhotoSourcePositions(browser, 'gml');
  await browser.waitFor(`document.querySelectorAll(".photo-camera-marker").length === ${FEATURES.length}`, 60000);
}

const layerTest = (name, run, { timeout = 240000, hold = false, viewport } = {}) => test(name, { skip: !chromePath || !app, timeout }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'photo-completion-ui-'));
  const browser = await openTestChrome();
  try {
    await openApp(browser, viewport);
    await buildLayer(browser, directory, { hold });
    await run(browser, directory);
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});

layerTest('the tool opens on its own from Verktøy, shows every task, and returns focus', async (browser) => {
  await openHub(browser);
  assert.equal(await browser.evaluate(`Boolean(document.querySelector('.photo-tools-popup'))`), false, 'the menu closes');
  assert.equal(await browser.evaluate(`${hub}.querySelector('h2').innerText`), 'Fullfør opplysninger');
  // B6: a task hub states its save semantics once.
  assert.deepEqual(await browser.evaluate(`Array.from(${hub}.querySelectorAll('[data-completion-save-semantics]')).map((e) => e.innerText)`), ['Endringer lagres i fotolaget med en gang.']);
  assert.equal(await browser.evaluate(`${hub}.querySelector('.photo-completion-target select').value`), 'gemini-legacy2019');
  // 2.0 format wording: the target names the format as the export picker does, and the closed select is wide enough to show it.
  const target = await browser.evaluate(`(() => { const select = ${hub}.querySelector('.photo-completion-target select'), style = getComputedStyle(select);
    const context = document.createElement('canvas').getContext('2d'); context.font = style.font;
    return { label: select.selectedOptions[0].text, text: context.measureText(select.selectedOptions[0].text).width, content: select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) }; })()`);
  assert.equal(target.label, 'Skråfoto 2019 – tilpasset Gemini VA');
  assert(target.text + 20 <= target.content, `the selected format fits beside the select arrow: ${JSON.stringify(target)}`);
  assert.deepEqual(await browser.evaluate(`Array.from(${hub}.querySelectorAll('[data-task]')).map((item) => item.dataset.task)`), ['captureTime', 'direction', 'placement', 'photographer']);
  assert.equal(await browser.evaluate(exportDialog), null, 'independent of the export dialog');
  assert.equal(await browser.evaluate(`${taskButton('captureTime')}.getAttribute('aria-current')`), 'true', 'what is genuinely missing comes first');
  assert.equal(await outstanding(browser, 'captureTime'), '2');
  assert.equal(await outstanding(browser, 'direction'), 'done');
  assert.equal(await outstanding(browser, 'placement'), '1');
  assert.equal(await statusLine(browser), 'Kan eksporteres, men følger ikke Skråfoto 2019-skjemaet');
  await screenshot(browser, '01-overview-1680');
  assert.equal(await browser.evaluate(`getComputedStyle(${hub}.querySelector('.photo-import-footer .gmi-primary-control')).color !== getComputedStyle(${hub}.querySelector('.photo-import-footer .gmi-primary-control')).backgroundColor`), true, 'the close button is legible');

  await showTask(browser, 'placement');
  assert.match(await panelText(browser, 'placement'), /1 plassering mangler posisjon og blir ikke med i leveransen/);
  assert.deepEqual(await browser.evaluate(`Array.from(${panel('placement')}.querySelectorAll('[data-completion-row]')).map((item) => item.innerText.trim())`), ['unplaced.jpg']);
  await showTask(browser, 'photographer');
  assert.match(await panelText(browser, 'photographer'), /Eksporteres når den er godtatt/);

  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor(`!${hub}`);
  assert.equal(await browser.evaluate(`document.activeElement === document.querySelector('.photo-tools-trigger')`), true, 'focus returns to Verktøy');
  // Two quick Escapes: Chrome skips cancel on the second, and the tool must still close and open again.
  await openHub(browser);
  await showTask(browser, 'captureTime');
  await realClick(browser, `Array.from(${rowOf('blank.jpg')}.querySelectorAll('button')).find((item) => item.innerText === 'Rediger…')`);
  await browser.waitFor(nested);
  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor(`!${nested}`);
  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor(`!${hub} && !document.querySelector('.photo-completion-dialog')`);
  await openHub(browser);
  await showTask(browser, 'placement');
  await clickSourceControl(browser, 'Koble og posisjoner bilder…', panel('placement'));
  await browser.waitFor(`document.querySelector('.photo-positioning-wizard') && !${hub}`);
});

layerTest('capture time: source values in place, the warning, corrections, nested dialog, Escape and genuine zero seconds', async (browser) => {
  await openHub(browser);
  await showTask(browser, 'captureTime');
  await screenshot(browser, '02-time-1680');
  const text = await panelText(browser, 'captureTime');
  assert.match(text, /Kreves av skjemaet, men stopper ikke eksporten/);
  assert.equal(await browser.evaluate(`Boolean(${panel('captureTime')}.querySelector('[data-adopt]'))`), false, 'source values need no adoption step');
  assert.deepEqual([await countOf(browser, 'captureTime', 'source'), await countOf(browser, 'captureTime', 'missing')], ['3', '2']);
  assert.equal(await browser.evaluate(`${panel('captureTime')}.querySelector('[data-export-warning="capture-time-schema"]').innerText`),
    'Opptakstid mangler for 2 bilder. GML-filen utelater disse opptakstidene og oppfyller derfor ikke Skråfoto 2019-skjemaet.');
  assert.deepEqual(await browser.evaluate(`Array.from(${panel('captureTime')}.querySelectorAll('[data-export-level]')).map((item) => item.querySelector('dd').innerText)`),
    ['Kan lages', 'Oppfylles ikke: opptakstid mangler for 2 bilder. XSD-validering er ikke kjørt.']);
  assert.match(await browser.evaluate(`${panel('captureTime')}.querySelector('[data-recommendation="capture-time-sources-differ"]').innerText`), /1 bilde har ulik opptakstid i kildene/);

  // Details are folded away, but still there.
  await openGroup(browser, 'captureTime', 'done');
  assert.match(await browser.evaluate(`${rowOf('heading.jpg')}.innerText`), /Godtatt: 12\.05\.2026 15:00:10 · tidssone ukjent · EXIF DateTimeOriginal/);
  // M3: saving the GML adopts no capture time, so the agreeing EXIF value stays the accepted one.
  assert.match(await browser.evaluate(`${rowOf('match.jpg')}.innerText`), /Godtatt: 12\.05\.2026 14:33:02,012 · tidssone ukjent · EXIF DateTimeOriginal/);
  assert.doesNotMatch(await browser.evaluate(`${rowOf('match.jpg')}.innerText`), /EXIF: /, 'source values start folded');
  assert.match(await rowText(browser, 'match.jpg'), /EXIF: 12\.05\.2026 14:33:02,012 · tidssone ukjent/);
  assert.match(await rowText(browser, 'match.jpg'), /GML · kilde\.gml: 12\.05\.2026 14:33:02 · tidssone ukjent/, 'the GML value stays evidence');
  assert.match(await browser.evaluate(`${rowOf('conflict.jpg')}.innerText`), /Kildene oppgir ulike tider\./);
  assert.doesNotMatch(await browser.evaluate(`${rowOf('conflict.jpg')}.innerText`), /prioriterte/);

  // A correction goes through the per-photo dialog; Escape closes only that dialog.
  const choose = `Array.from(${rowOf('conflict.jpg')}.querySelectorAll('button')).find((item) => item.innerText === 'Rediger…')`;
  await realClick(browser, choose);
  await browser.waitFor(nested);
  await screenshot(browser, '03-nested-1680');
  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor(`!${nested}`);
  assert.equal(await browser.evaluate(`Boolean(${hub})`), true, 'Escape in the nested dialog leaves the hub open');
  assert.equal(await browser.evaluate(`document.activeElement === ${choose}`), true, 'focus returns to the row action');
  await realClick(browser, choose);
  await browser.waitFor(nested);
  // M3: the automatic value is EXIF, so the deliberate per-photo correction chooses the GML value.
  await browser.evaluate(`Array.from(${nested}.querySelectorAll('label.photo-metadata-choice')).find((item) => item.innerText.startsWith('GML')).querySelector('input').click()`);
  await clickSourceControl(browser, 'Lagre', nested);
  await browser.waitFor(`!${nested}`);
  assert.equal(await browser.evaluate(`${hub}.contains(document.activeElement)`), true, 'focus stays in the hub');
  assert.equal(await message(browser), 'Opptaksdata lagret for conflict.jpg');
  await browser.waitFor(`${rowOf('conflict.jpg')}.innerText.includes('GML · kilde.gml')`);
  assert.doesNotMatch(await browser.evaluate(`${rowOf('conflict.jpg')}.innerText`), /Kildene oppgir ulike/, 'a person has settled it');

  // A source with minutes only: an untouched prefill is refused, and the deliberate confirmation is saved as manual.
  await clickSourceControl(browser, 'Rediger…', rowOf('minute.jpg'));
  await browser.waitFor(nested);
  await browser.evaluate(`${nested}.querySelector('input[value="other"]').click()`);
  await browser.waitFor(`${nested}.querySelector('input[type=time]')`);
  assert.equal(await browser.evaluate(`${nested}.querySelector('input[type=time]').value.slice(0, 5)`), '14:33');
  assert.match(await browser.evaluate(`${nested}.querySelector('.photo-capture-time-help').innerText`), /Bare dato eksporteres ikke til Gemini VA/);
  await clickSourceControl(browser, 'Lagre', nested);
  await browser.waitFor(`${nested}.querySelector('[role=alert]')?.innerText.includes('Kilden har ikke sekunder. Oppgi sekunder.')`);
  await screenshot(browser, '04-zero-seconds-1680');
  assert.equal(await browser.evaluate(`Boolean(${nested})`), true, 'nothing was saved');
  await browser.evaluate(`${nested}.querySelector('.photo-metadata-seconds input').click()`);
  await browser.waitFor(`!${nested}.querySelector('[role=alert]')`);
  await clickSourceControl(browser, 'Lagre', nested);
  await browser.waitFor(`!${nested} && ${panel('captureTime')}.querySelector('[data-group="done"] summary')?.innerText === 'Ferdig (4)'`);
  assert.match(await browser.evaluate(`${rowOf('minute.jpg')}.innerText`), /Godtatt: 12\.05\.2026 14:33:00 · tidssone ukjent · Manuell/, 'the source is not credited with seconds it never gave');
  assert.match(await rowText(browser, 'minute.jpg'), /GML · kilde\.gml: 12\.05\.2026 14:33 · uten sekunder/, 'the source value stays as it was');

  // A changed time needs no confirmation: the box disappears once a real second is entered.
  await clickSourceControl(browser, 'Rediger…', rowOf('blank.jpg'));
  await browser.waitFor(nested);
  await browser.evaluate(`${nested}.querySelector('input[value="other"]').click()`);
  assert.equal(await browser.evaluate(`Boolean(${nested}.querySelector('.photo-metadata-seconds'))`), false, 'no source value, so nothing to confirm');
  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor(`!${nested}`);

  // Manual bulk: seconds required, timezone left unknown, and only the selected row is written.
  const form = `${panel('captureTime')}.querySelector('[data-manual-fill="captureTime"]')`;
  await expand(browser, form);
  assert.equal(await browser.evaluate(`${form}.querySelector('button[type=submit]').disabled`), true, 'nothing selected');
  assert.match(await browser.evaluate(`${form}.innerText`), /Velg bilder i listen først/);
  await browser.evaluate(`${rowOf('blank.jpg')}.querySelector('input[type=checkbox]').click()`);
  await browser.waitFor(`${form}.querySelector('button[type=submit]').innerText === 'Bruk på 1 valgt bilde'`);
  assert.match(await browser.evaluate(`${form}.innerText`), /Samme tidspunkt brukes på 1 bilde/);
  await setValue(browser, `${form}.querySelector('input[type=date]')`, '2026-05-12');
  await clickSourceControl(browser, 'Bruk på 1 valgt bilde', form);
  await browser.waitFor(`${form}.querySelector('[role=alert]')?.innerText === 'Oppgi klokkeslett med sekunder.'`);
  await setValue(browser, `${form}.querySelector('input[type=time]')`, '09:15:00');
  assert.equal(await browser.evaluate(`${form}.querySelector('select').value`), '', 'unknown timezone is the default');
  await clickSourceControl(browser, 'Bruk på 1 valgt bilde', form);
  await browser.waitFor(`${panel('captureTime')}.querySelector('[data-group="done"] summary')?.innerText === 'Ferdig (5)'`);
  assert.match(await browser.evaluate(`${rowOf('blank.jpg')}.innerText`), /Godtatt: 12\.05\.2026 09:15:00 · tidssone ukjent · Manuell \(samme verdi for flere\)/);
  assert.equal(await outstanding(browser, 'captureTime'), 'done');
});

// M5 (Batch C): the ordered Opptakstid steps. minute.jpg has an unaccepted GML time without seconds, so it is completed
// from that evidence (step 1) and technically (step 3), never estimated; blank.jpg has no date evidence at all.
layerTest('capture-date completion: source minute value, technical seconds and the median estimate, each explicit and undoable, reach Gemini GML', async (browser, directory) => {
  await openHub(browser);
  await showTask(browser, 'captureTime');
  const step = (key) => `${panel('captureTime')}.querySelector('[data-capture-step="${key}"]')`;
  const tick = (key, group) => browser.evaluate(`${step(key)}.querySelector('[data-capture-group="${group}"] input').click()`);
  assert.deepEqual(await browser.evaluate(`Array.from(${panel('captureTime')}.querySelectorAll('[data-capture-step]')).map((e) => e.dataset.captureStep)`), ['source'], 'steps with nothing to offer are hidden');
  assert.equal(await browser.evaluate(`${step('source')}.querySelector('[data-capture-group="minute"]').innerText.trim()`), 'Klokkeslett uten sekunder (1)');
  assert.equal(await browser.evaluate(`${step('source')}.querySelector('[data-capture-apply]').disabled`), true, 'nothing is chosen by default');
  await browser.evaluate(`${step('source')}.querySelector('summary').click()`);
  assert.match(await browser.evaluate(`${step('source')}.querySelector('details li').innerText`), /^minute\.jpg · 12\.05\.2026 14:33 · uten sekunder/);
  await screenshot(browser, '12-capture-steps-before');
  await tick('source', 'minute');
  await clickSourceControl(browser, 'Bruk valgte kildeverdier', step('source'));
  await browser.waitFor(`${step('technical')}`);
  // C1.2: the outcome stays beside «Angre» in the step, with the actual count; the footer does not repeat it.
  assert.match(await browser.evaluate(`${step('source')}.querySelector('[data-capture-result] [role=status]').innerText`), /^Godtatt for 1 bilde: 1 uten sekunder \(1 fra GML\)\./);
  assert.equal(await message(browser), '');
  // C1.4: optional technical completion is compact (folded) for Gemini, and explains itself from the eligible rows.
  assert.equal(await browser.evaluate(`${step('technical')}.querySelector('[data-capture-compact]').open`), false);
  await browser.evaluate(`${step('technical')}.querySelector('[data-capture-compact] > summary').click()`);
  assert.equal(await browser.evaluate(`${step('technical')}.querySelector('[data-capture-group="seconds"]').innerText.trim()`), 'Fyll ut 00 sekunder for 1 bilde med klokkeslett uten sekunder.');
  assert.match(await browser.evaluate(`${step('technical')}.querySelector('[data-capture-explanation]').innerText`), /^1 bilde har dato og klokkeslett uten sekunder \(1 fra GML\)\. Datoen er nok for leveransen\./);
  await tick('technical', 'seconds');
  await clickSourceControl(browser, 'Fyll ut', step('technical'));
  await browser.waitFor(`${step('technical')}.querySelector('[data-capture-undo]')`);
  assert.match(await browser.evaluate(`${step('technical')}.querySelector('[data-capture-result] [role=status]').innerText`), /^Teknisk utfylt for 1 bilde: 1 fikk 00 sekunder\./);
  await screenshot(browser, '12-technical-result');
  await openGroup(browser, 'captureTime', 'done');
  assert.match(await rowText(browser, 'minute.jpg'), /12\.05\.2026 14:33:00 · Sekunder teknisk utfylt.*teknisk utfylt/);
  // The estimate: the median of 4 known dates (minute.jpg's completed date counts; conflict.jpg's disagreeing sources do not), prefilled within 7 days.
  const form = `${panel('captureTime')}.querySelector('[data-estimated-dates]')`;
  const date = `${form}.querySelector('input[type=date]')`;
  assert.equal(await browser.evaluate(`${date}.value`), '2026-05-12');
  assert.equal(await browser.evaluate(`${form}.querySelectorAll('input[type=time],select').length`), 0);
  assert.equal(await browser.evaluate(`${form}.querySelector('[data-estimate-basis]').innerText`), 'Forslag: 12.05.2026 — median av 4 kjente opptaksdatoer i fotolaget (12.05.2026). Gjelder 1 bilde uten datobevis. Lagres som anslått dato med kl. 12:00:00 som teknisk standard.');
  await screenshot(browser, '12-estimated-before');
  // The one-click action fills every photo without date evidence, even with only one row selected.
  await browser.evaluate(`${rowOf('blank.jpg')}.querySelector('input[type=checkbox]')?.click()`);
  await clickSourceControl(browser, 'Bruk foreslått dato på 1 bilde', form);
  await browser.waitFor(`${taskButton('captureTime')}.querySelector('.photo-completion-task-done')`);
  assert.equal(await browser.evaluate(`Boolean(${nested})`), false, 'no confirmation dialog');
  assert.equal(await countOf(browser, 'captureTime', 'missing'), '0');
  assert.equal(await browser.evaluate(`Boolean(${panel('captureTime')}.querySelector('[data-export-warning="capture-time-schema"]'))`), false);
  assert.match(await panelText(browser, 'captureTime'), /1 bilde har anslått dato/);
  assert.match(await panelText(browser, 'captureTime'), /1 bilde har teknisk utfylt klokkeslett eller sekunder\. De utfylte delene er ikke målt/);
  // C1.5: user decisions are listed under Informasjon, not «Bør kontrolleres».
  assert.equal(await browser.evaluate(`Boolean(${panel('captureTime')}.querySelector('[data-completion-info] [data-recommendation="capture-time-technical"]'))`), true);
  assert.equal(await browser.evaluate(`Boolean(${panel('captureTime')}.querySelector('[aria-label="Bør kontrolleres"] [data-recommendation="capture-time-estimated"]'))`), false);
  assert.match(await browser.evaluate(`${form}.querySelector('[data-capture-result="estimate"] [role=status]').innerText`), /^Anslått dato 12\.05\.2026 er brukt på 1 bilde uten datobevis\./);
  await openGroup(browser, 'captureTime', 'done');
  assert.match(await rowText(browser, 'blank.jpg'), /12\.05\.2026 12:00:00.*Anslått/);
  assert.match(await rowText(browser, 'heading.jpg'), /15:00:10/);
  await screenshot(browser, '13-estimated-applied');
  // Undo remains available after switching completion tasks.
  await showTask(browser, 'direction');
  await showTask(browser, 'captureTime');
  await clickSourceControl(browser, 'Angre anslått dato', form);
  await browser.waitFor(`${form}.querySelector('button[type=submit]')`);
  assert.equal(await countOf(browser, 'captureTime', 'missing'), '1');
  await setValue(browser, date, '2024-02-29');
  await clickSourceControl(browser, 'Bruk valgt dato på 1 bilde', form);
  await browser.waitFor(`${taskButton('captureTime')}.querySelector('.photo-completion-task-done')`);
  await openGroup(browser, 'captureTime', 'done');
  // An existing estimate opens in date-only mode. Adjusting it cannot request or retain another time.
  await clickSourceControl(browser, 'Rediger…', rowOf('blank.jpg'));
  await browser.waitFor(nested);
  assert.equal(await browser.evaluate(`${nested}.querySelector('.photo-metadata-estimated input').checked`), true);
  assert.equal(await browser.evaluate(`${nested}.querySelector('input[type=time]')`), null);
  await setValue(browser, `${nested}.querySelector('input[type=date]')`, '2025-12-31');
  await screenshot(browser, '14-estimated-individual');
  await clickSourceControl(browser, 'Lagre', nested);
  await browser.waitFor(`!${nested}`);
  await clickSourceControl(browser, 'Angre anslått dato', form);
  await browser.waitFor(`!${form} || !${form}.querySelector('[data-undo-estimated-dates]')`);
  assert.match(await message(browser), /senere endringer/);
  assert.match(await rowText(browser, 'blank.jpg'), /31\.12\.2025 12:00:00.*Anslått/, 'the individual correction survives the undo');
  await closeHub(browser);
  await openExport(browser);
  await buildPreview(browser);
  const { gml, entries } = await downloadZip(browser, directory);
  const xml = strFromU8(entries[gml]);
  const times = exportedTimes(xml);
  assert.equal(times.get('minute.jpg'), '2026-05-12T14:33:00', 'the technically completed value is written in full');
  assert.equal(times.get('blank.jpg'), '2025-12-31T12:00:00');
  assert.equal(times.get('heading.jpg'), '2026-05-12T15:00:10');
  const { photos } = assertGeminiConventions(xml);
  const photographers = Object.fromEntries(photos.map((photo) => [
    photo.getElementsByTagNameNS('http://www.opengis.net/gml/3.2', 'name')[0].textContent,
    photo.getElementsByTagNameNS(photo.namespaceURI, 'fotograf')[0]?.textContent ?? null,
  ]));
  assert.deepEqual(photographers, {
    'match.jpg': null, 'conflict.jpg': null, 'minute.jpg': null, 'heading.jpg': 'Kari Nordmann', 'blank.jpg': null,
  });
});

layerTest('estimated date panel fits narrow screens and a missing photo supports individual estimate or precise time', async (browser) => {
  await openHub(browser);
  await showTask(browser, 'captureTime');
  const form = `${panel('captureTime')}.querySelector('[data-estimated-dates]')`;
  const layout = await browser.evaluate(`(() => { const box=${form}.getBoundingClientRect(); return { fits:box.left >= 0 && box.right <= innerWidth, scroll:document.documentElement.scrollWidth <= innerWidth }; })()`);
  assert.deepEqual(layout, { fits: true, scroll: true });
  await screenshot(browser, '15-estimated-narrow');
  await clickSourceControl(browser, 'Rediger…', rowOf('blank.jpg'));
  await browser.waitFor(nested);
  assert(await browser.evaluate(`Boolean(${nested}.querySelector('input[type=time]'))`), 'precise editing is preserved');
  await browser.evaluate(`${nested}.querySelector('.photo-metadata-estimated input').click()`);
  assert.equal(await browser.evaluate(`${nested}.querySelector('input[type=time]')`), null);
  await setValue(browser, `${nested}.querySelector('input[type=date]')`, '2026-02-01');
  await clickSourceControl(browser, 'Lagre', nested);
  await browser.waitFor(`!${nested}`);
  assert.equal(await countOf(browser, 'captureTime', 'missing'), '1');
}, { viewport: { width: 600, height: 700 } });

layerTest('direction: source values and defaults are in place, 0° is ordinary, and manual entry replaces a default', async (browser) => {
  await openHub(browser);
  await showTask(browser, 'direction');
  await screenshot(browser, '05-direction-1680');
  assert.equal(await outstanding(browser, 'direction'), 'done');
  assert.equal(await browser.evaluate(`Boolean(${panel('direction')}.querySelector('[data-adopt], [data-completion-zero], [data-completion-actions="review"]'))`), false, 'no adoption step and no 0° workflow');
  assert.deepEqual([await countOf(browser, 'direction', 'source'), await countOf(browser, 'direction', 'default')], ['3', '2']);
  assert.match(await browser.evaluate(`${panel('direction')}.querySelector('[data-recommendation="direction-defaulted"]').innerText`), /2 plasseringer har standardretning 0°, fordi ingen kilde oppgir retning/);
  assert.match(await browser.evaluate(`${panel('direction')}.querySelector('[data-recommendation="direction-sources-differ"]').innerText`), /1 plassering har ulik retning i kildene\. GML er brukt\./);
  assert.equal(await browser.evaluate(`${rowOf('blank.jpg')}.closest('[data-group]').dataset.group`), 'defaulted');
  assert.match(await browser.evaluate(`${rowOf('blank.jpg')}.innerText`), /Standard: 0° N/);

  await openGroup(browser, 'direction', 'done');
  assert.match(await browser.evaluate(`${rowOf('match.jpg')}.innerText`), /Godtatt: 0° N · GML · kilde\.gml/);
  assert.match(await browser.evaluate(`${rowOf('conflict.jpg')}.innerText`), /Godtatt: 91° Ø · GML · kilde\.gml/, 'whole degrees on screen');
  assert.match(await rowText(browser, 'conflict.jpg'), /GML · kilde\.gml: 90\.5° fra geografisk nord/, 'the source precision is one fold away');
  assert.match(await browser.evaluate(`${rowOf('heading.jpg')}.innerText`), /Godtatt: 0° N · GML[\s\S]*Kildene oppgir ulike verdier\. GML er brukt\./);

  // Manual: an explicit selection, no default value, and a note for 0.
  const form = `${panel('direction')}.querySelector('[data-manual-fill="direction"]')`;
  await expand(browser, form);
  assert.equal(await browser.evaluate(`${form}.querySelector('input').value`), '', 'no prefilled value');
  assert.equal(await browser.evaluate(`${form}.querySelector('button[type=submit]').disabled`), true);
  await browser.evaluate(`${rowOf('minute.jpg')}.querySelector('input[type=checkbox]').click()`);
  await setValue(browser, `${form}.querySelector('input')`, '0');
  await browser.waitFor(`${form}.querySelector('[data-zero-direction-note]')?.innerText === '0° betyr nord, ikke ukjent retning.'`);
  await setValue(browser, `${form}.querySelector('input')`, '200');
  await browser.waitFor(`!${form}.querySelector('[data-zero-direction-note]')`);
  await clickSourceControl(browser, 'Bruk på 1 valgt plassering', form);
  await browser.waitFor(`${panel('direction')}.querySelector('[data-group="done"] summary')?.innerText === 'Ferdig (4)'`);
  assert.deepEqual([await countOf(browser, 'direction', 'manual'), await countOf(browser, 'direction', 'default')], ['1', '1']);
  assert.equal(await statusLine(browser), 'Kan eksporteres, men følger ikke Skråfoto 2019-skjemaet');
});

layerTest('profiles: requirements change with the target; the choice and AsBuilt context survive, reach export and stay off the photos', async (browser) => {
  await openHub(browser);
  const target = `${hub}.querySelector('.photo-completion-target select')`;
  const taskLabel = (key) => browser.evaluate(`${taskButton(key)}.querySelector('small').innerText`);
  assert.equal(await taskLabel('captureTime'), 'Anbefalt');
  assert.equal(await taskLabel('photographer'), 'Valgfritt');
  await showTask(browser, 'photographer');
  for (const [width, height] of [[1280, 720], [1366, 768]]) {
    await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await screenshot(browser, `photographer-${width}x${height}`);
  }

  await setSelect(browser, target, 'legacy2019');
  await browser.waitFor(`${taskButton('captureTime')}.querySelector('small').innerText === 'Påkrevd'`);
  assert.equal(await taskLabel('photographer'), 'Valgfritt');
  await showTask(browser, 'photographer');
  await browser.waitFor(`${panel('photographer')}.querySelector('[data-group="done"] summary')?.innerText === 'Ferdig (1)'`);
  assert.equal(await browser.evaluate(`Boolean(${panel('photographer')}.querySelector('[data-adopt]'))`), false, 'EXIF Artist needs no adoption step');
  await openGroup(browser, 'photographer', 'done');
  assert.match(await browser.evaluate(`${rowOf('heading.jpg')}.innerText`), /Godtatt: Kari Nordmann · EXIF Artist/);

  await setSelect(browser, target, 'asbuilt52');
  await browser.waitFor(taskButton('context'));
  assert.equal(await taskLabel('direction'), 'Valgfritt');
  assert.equal(await taskLabel('photographer'), 'Tas ikke med i denne leveransen');
  assert.equal(await browser.evaluate(`${hub}.querySelector('.photo-completion-nav-label').innerText`), 'Andre opplysninger');
  await showTask(browser, 'photographer');
  assert.match(await panelText(browser, 'photographer'), /Fotograf eksporteres ikke til dette målet/);
  await showTask(browser, 'context');
  await screenshot(browser, '06-context-1680');
  assert.equal(await outstanding(browser, 'context'), '7');
  assert.equal(await browser.evaluate(`${panel('context')}.querySelector('[data-context-field="surveyDate"] input').value`), '', 'Datafangstdato is never filled from photos');
  await setValue(browser, `${panel('context')}.querySelector('[data-context-field="surveyDate"] input')`, '2026-05-12');
  await setValue(browser, `${panel('context')}.querySelector('[data-context-field="projectName"] input')`, 'Syntetisk prosjekt');
  await setSelect(browser, `${panel('context')}.querySelector('[data-context-field="horizontalMethod"] select')`, '99');
  await browser.waitFor(`${taskButton('context')}.querySelector('.photo-completion-task-count')?.dataset.outstanding === '4'`);
  assert.equal(await browser.evaluate(`${panel('context')}.querySelector('[data-context-field="surveyDate"]').hasAttribute('data-missing')`), false);
  assert.equal(await browser.evaluate(`${panel('context')}.querySelector('[data-context-field="datasetName"]').hasAttribute('data-missing')`), true);

  // Remembered for the session, and shared with the export wizard.
  await closeHub(browser);
  await openHub(browser);
  assert.equal(await browser.evaluate(`${target}.value`), 'asbuilt52');
  await showTask(browser, 'context');
  assert.equal(await browser.evaluate(`${panel('context')}.querySelector('[data-context-field="projectName"] input').value`), 'Syntetisk prosjekt');
  await closeHub(browser);
  await openExport(browser);
  assert.equal(await selectedFormat(browser), 'asbuilt52', 'the wizard shows the target chosen in the hub');
  assert.equal(await browser.evaluate(`Boolean(${exportDialog}.querySelector('[data-context-field], [aria-label^="Eksport Prosjektnavn"]'))`), false, 'the hub is the only form');
  const missingContext = () => browser.evaluate(`Array.from(${exportDialog}.querySelectorAll('[data-diagnostic-code="invalid-context"] li')).map((item) => item.textContent.split(':')[0])`);
  assert.deepEqual(await missingContext(), ['Datasettets navn', 'Målemetode høyde', 'Stedfestingsårsak', 'Stedfestingsforhold'], 'the three values accepted in the hub are not reported');
  assert.equal(await canAdvance(browser), false);
  await closeExport(browser);
  await openHub(browser);
  await showTask(browser, 'context');
  await setValue(browser, `${panel('context')}.querySelector('[data-context-field="datasetName"] input')`, 'Fra fullføring');
  await closeHub(browser);
  await openExport(browser);
  assert.deepEqual(await missingContext(), ['Målemetode høyde', 'Stedfestingsårsak', 'Stedfestingsforhold'], 'one set of delivery values: an edit in the hub is what the wizard sees');
  await closeExport(browser);
  await openHub(browser);
  await showTask(browser, 'context');
  assert.equal(await browser.evaluate(`${panel('context')}.querySelector('[data-context-field="datasetName"] input').value`), 'Fra fullføring', 'and opening the wizard changed nothing');
  await closeHub(browser);

  // Nothing about the delivery reaches browser storage.
  assert.equal(await browser.evaluate(`JSON.stringify({ ...localStorage, ...sessionStorage }).includes('Syntetisk prosjekt')`), false);

  // The export configuration ends with the session.
  await clickSourceControl(browser, 'Lukk FOTO', 'document');
  await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
  await browser.evaluate(`document.querySelector('button[aria-label^="Fjern fotokartlag"]').click()`);
  await clickSourceControl(browser, 'Fjern', 'document');
  await browser.waitFor(`!document.querySelector('section[aria-label^="Fotokartlag"]')`);
});

layerTest('layer deletion and session reset clear the transient configuration', async (browser, directory) => {
  await openHub(browser);
  await setSelect(browser, `${hub}.querySelector('.photo-completion-target select')`, 'legacy2019');
  await closeHub(browser);
  await clickSourceControl(browser, 'Lukk FOTO', 'document');
  await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
  await browser.evaluate(`document.querySelector('button[aria-label^="Fjern fotokartlag"]').click()`);
  await clickSourceControl(browser, 'Fjern', 'document');
  await browser.waitFor(`!document.querySelector('section[aria-label^="Fotokartlag"]')`);

  await buildLayer(browser, directory);
  await openHub(browser);
  assert.equal(await browser.evaluate(`${hub}.querySelector('.photo-completion-target select').value`), 'gemini-legacy2019', 'a new layer starts at the default');
  await setSelect(browser, `${hub}.querySelector('.photo-completion-target select')`, 'asbuilt52');
  await closeHub(browser);
  await clickSourceControl(browser, 'Lukk FOTO', 'document');
  await browser.waitFor('!document.querySelector(".photo-workspace-shell")');
  await browser.evaluate(`document.querySelector('[aria-label="Nullstill og åpne ny fil"]').click()`);
  await confirmSessionReset(browser);
  await browser.waitFor(`!document.querySelector('section[aria-label^="Fotokartlag"]')`);
  await clickSourceControl(browser, 'Bilder', 'document');
  await browser.waitFor(importDialog);
  assert.equal(await browser.evaluate(`document.querySelector('.photo-completion-dialog')`), null);
});

layerTest('the Save/Discard boundary comes first when Edit mode has unsaved changes', async (browser) => {
  await enterEditMode(browser);
  await rotateSelected(browser, 90);
  await browser.waitFor(`${commandBar}.innerText.includes('1')`);
  await openTool(browser, 'Fullfør opplysninger…');
  await browser.waitFor('document.querySelector(".photo-edit-boundary[open]")');
  assert.equal(await browser.evaluate(`Boolean(${hub})`), false, 'the tool waits for the boundary');
  await pressKey(browser, 'Escape', KEYS.Escape);
  await browser.waitFor('!document.querySelector(".photo-edit-boundary[open]")');
  assert.equal(await browser.evaluate(`Boolean(${commandBar})`), true, 'Escape keeps editing, and nothing opens');
  assert.equal(await browser.evaluate(`Boolean(${hub})`), false);

  await openTool(browser, 'Fullfør opplysninger…');
  await browser.waitFor('document.querySelector(".photo-edit-boundary[open]")');
  await clickSourceControl(browser, 'Forkast endringer', 'document.querySelector(".photo-edit-boundary[open]")');
  await browser.waitFor(hub);
  assert.equal(await browser.evaluate(`Boolean(${commandBar})`), false, 'Edit mode ended first');
  await showTask(browser, 'direction');
  assert.equal(await countOf(browser, 'direction', 'manual'), '0', 'discarded staged changes count for nothing');
  await closeHub(browser);

  await enterEditMode(browser);
  await rotateSelected(browser, 120);
  await openTool(browser, 'Fullfør opplysninger…');
  await browser.waitFor('document.querySelector(".photo-edit-boundary[open]")');
  await clickSourceControl(browser, 'Lagre endringer', 'document.querySelector(".photo-edit-boundary[open]")');
  await browser.waitFor(hub);
  await showTask(browser, 'direction');
  assert.equal(await countOf(browser, 'direction', 'manual'), '1', 'the saved direction is canonical, so readiness sees it');
});

layerTest('pending EXIF: rows say so, no GML time is adopted, and the panel follows the read without reopening', async (browser) => {
  await openHub(browser);
  await showTask(browser, 'captureTime');
  await browser.waitFor(`${panel('captureTime')}.querySelector('[data-recommendation="evidence-pending"]')`);
  assert.match(await panelText(browser, 'captureTime'), /Leser fortsatt bildedata for \d+ bilder/);
  assert.match(await browser.evaluate(`${rowOf('blank.jpg')}.innerText`), /Leser bildedata/);
  assert.equal(await browser.evaluate(`${rowOf('blank.jpg')}.querySelector('input[type=checkbox]')`), null, 'a row still being read cannot be selected');
  assert.equal(await browser.evaluate(`Array.from(${rowOf('blank.jpg')}.querySelectorAll('button')).length`), 0, 'and offers no edit');
  assert.equal(await countOf(browser, 'captureTime', 'source'), '0', 'saving the GML adopted no capture time (M3)');
  await screenshot(browser, '07-pending-1680');
  await browser.evaluate(`(() => { const held = window.__heldReads; window.__heldReads = null; held.forEach((read) => read()); })()`);
  await browser.waitFor(`!${panel('captureTime')}.querySelector('[data-recommendation="evidence-pending"]')`, 60000);
  assert.match(await browser.evaluate(`${rowOf('blank.jpg')}.innerText`), /Ingen kildeverdi/);
  await openGroup(browser, 'captureTime', 'done');
  assert.match(await rowText(browser, 'match.jpg'), /EXIF: 12\.05\.2026 14:33:02,012/);
  assert.equal(await countOf(browser, 'captureTime', 'source'), '3', 'the EXIF time arrived on its own');
}, { hold: true });

layerTest('constrained screens: no horizontal scroll, header and footer stay in view, and the panel scrolls', async (browser) => {
  await openHub(browser);
  await showTask(browser, 'captureTime');
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 600], [390, 844]]) {
    await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await browser.waitFor(`innerWidth === ${width} && innerHeight === ${height}`);
    await screenshot(browser, `08-time-${width}x${height}`);
    const layout = await browser.evaluate(`(() => { const box = (selector) => ${hub}.querySelector(selector).getBoundingClientRect().toJSON(); const dialog = ${hub}.getBoundingClientRect().toJSON();
      const panelElement = ${hub}.querySelector('.photo-completion-panel');
      return { dialog, header: box('.photo-collection-header'), footer: box('.photo-import-footer'), nav: box('.photo-completion-nav'), panel: panelElement.getBoundingClientRect().toJSON(),
        panelOverflow: panelElement.scrollWidth - panelElement.clientWidth, bodyOverflow: ${hub}.scrollWidth - ${hub}.clientWidth, frameOverflow: ${hub}.querySelector('.photo-collection-frame').scrollHeight - ${hub}.clientHeight }; })()`);
    const context = `${width}x${height} panel+${layout.panelOverflow} dialog+${layout.bodyOverflow} frame+${layout.frameOverflow}: ${JSON.stringify(layout)}`;
    assert(layout.dialog.right <= width && layout.dialog.bottom <= height && layout.dialog.left >= 0 && layout.dialog.top >= 0, context);
    assert(layout.panelOverflow <= 1 && layout.bodyOverflow <= 1, context);
    assert(layout.frameOverflow <= 1, context);
    assert(layout.header.top >= layout.dialog.top && layout.footer.bottom <= layout.dialog.bottom + 1, context);
    assert(layout.panel.height >= 150, context);
  }
  // At phone width the task list runs along the top and every task stays reachable.
  assert.deepEqual(await browser.evaluate(`(() => { const nav = ${hub}.querySelector('.photo-completion-nav').getBoundingClientRect(), panelBox = ${hub}.querySelector('.photo-completion-panel').getBoundingClientRect(); return [nav.bottom <= panelBox.top + 1, Math.abs(nav.left - panelBox.left) <= 1]; })()`), [true, true]);
  await showTask(browser, 'direction');
  await browser.evaluate(`${panel('direction')}.querySelector('[data-completion-actions="map"] button').scrollIntoView({ block: 'center' })`);
  await screenshot(browser, '09-direction-390');
  const nestedLayout = async () => {
    await browser.evaluate(`Array.from(${hub}.querySelectorAll('[data-task="captureTime"]'))[0].click()`);
    await browser.waitFor(panel('captureTime'));
    await openGroup(browser, 'captureTime', 'done');
    await browser.evaluate(`Array.from(${rowOf('conflict.jpg')}.querySelectorAll('button')).find((item) => item.textContent === 'Rediger…').click()`);
    await browser.waitFor(nested);
    return browser.evaluate(`(() => { const box = ${nested}.getBoundingClientRect(); return { fits: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight }; })()`);
  };
  assert.deepEqual(await nestedLayout(), { fits: true });
});

test('M4 filename provenance, unaccepted GML evidence and explicit adoption at laptop sizes', { skip: !chromePath || !app, timeout: 180000 }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'photo-m4-ui-'));
  const browser = await openTestChrome();
  const names = ['20261014_143302.jpg', '20261015_1433.jpg', '20261016.jpg', 'waiting.jpg', 'exif.jpg'];
  try {
    await openApp(browser, { width: 1280, height: 720 });
    const files = await Promise.all(names.map(async (name) => {
      const file = path.join(directory, name);
      await writeFile(file, gpsJpeg({ noLocation: true, ...(name === 'exif.jpg' ? { captureTime: '2026:05:12 14:33:02' } : {}) }));
      return file;
    }));
    await clickSourceControl(browser, 'Bilder', 'document');
    await browser.waitFor(importDialog);
    await addImportFiles(browser, files);
    await waitForThumbnails(browser);
    await browser.waitFor(`${importDialog}.dataset.exifPending === '0'`);
    await chooseImportPlacement(browser, 'none');
    await browser.evaluate(`Array.from(${importDialog}.querySelectorAll('.photo-import-capture label input')).forEach(e => { if (!e.checked) e.click(); })`);
    assert.equal(await browser.evaluate(`${importDialog}.querySelectorAll('.photo-import-capture input:checked').length`), 2);
    await clickImport(browser, await browser.evaluate(`${importDialog}.querySelector('.photo-import-footer .gmi-primary-control').textContent`));
    await browser.waitFor('document.querySelector(".photo-workspace-shell")');
    const gml = path.join(directory, 'M4-kilde.gml');
    await writeFile(gml, completionGmlText(names.map((name) => ({ name, ...(name === 'waiting.jpg' ? { time: '2026-05-12T14:40:00' }
      : name === 'exif.jpg' ? { time: '2026-05-12T15:00:00' } : {}) }))));
    await stagePhotoSource(browser, gml, 'gml');
    assert.equal(await browser.evaluate(`document.querySelectorAll('[data-gml-capture] input[type=checkbox]').length`), 1);
    assert.equal(await browser.evaluate(`Array.from(document.querySelectorAll('[data-gml-capture] input[type=checkbox]')).some(e => e.checked)`), false);
    await savePhotoSource(browser, 'gml');
    await applyPhotoSourcePositions(browser, 'gml');
    await openHub(browser);
    await showTask(browser, 'captureTime');
    assert.equal(await countOf(browser, 'captureTime', 'filename'), '3');
    assert.equal(await countOf(browser, 'captureTime', 'source'), '1');
    assert.match(await rowText(browser, 'waiting.jpg'), /GML-verdien er ikke godtatt/);
    assert(await browser.evaluate(`(() => { const note = ${rowOf('waiting.jpg')}.querySelector('.photo-completion-row-note'), probe = document.createElement('span');
      probe.style.color = 'var(--gmi-validation-compact-warning-text)'; note.append(probe);
      const matches = note.dataset.validationTone === 'warning' && getComputedStyle(note).color === getComputedStyle(probe).color;
      probe.remove(); return matches; })()`));
    assert.doesNotMatch(await rowText(browser, 'waiting.jpg'), /Fjernet av deg/);
    // C1.4: accepted filename dates (without seconds, or date only) are done; their precision stays visible.
    await openGroup(browser, 'captureTime', 'done');
    assert.match(await rowText(browser, '20261015_1433.jpg'), /uten sekunder.*Tolket fra filnavn/);
    assert.match(await rowText(browser, '20261016.jpg'), /bare dato.*Tolket fra filnavn/);
    assert.match(await browser.evaluate(`${rowOf('exif.jpg')}.innerText`), /Godtatt:.*EXIF DateTimeOriginal/);
    for (const [width, height] of [[1280, 720], [1366, 768]]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await browser.evaluate(`(${panel('captureTime')}).closest('.photo-completion-panel').scrollTop = 0`);
      assert(await browser.evaluate(`(() => { const r = ${hub}.getBoundingClientRect(), footer = ${hub}.querySelector('.photo-import-footer').getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth && footer.bottom <= innerHeight && ${hub}.scrollWidth <= ${hub}.clientWidth; })()`));
      await screenshot(browser, `m4-completion-${width}x${height}`);
      // C1.4: accepted filename dates (date-only and without seconds) are done, not a problem list.
      await browser.evaluate(`${panel('captureTime')}.querySelector('[data-group="done"]').scrollIntoView({ block: 'start' })`);
      await screenshot(browser, `m4-completion-values-${width}x${height}`);
    }
    await realClick(browser, `Array.from(${rowOf('20261015_1433.jpg')}.querySelectorAll('button')).find(e => e.innerText === 'Rediger…')`);
    await browser.waitFor(nested);
    assert.match(await browser.evaluate(`${nested}.querySelector('.photo-metadata-current').innerText`), /uten sekunder.*Tolket fra filnavn/);
    for (const [width, height] of [[1280, 720], [1366, 768]]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await screenshot(browser, `m4-filename-dialog-${width}x${height}`);
    }
    await pressKey(browser, 'Escape', KEYS.Escape);
    await browser.waitFor(`!${nested}`);
    await realClick(browser, `Array.from(${rowOf('waiting.jpg')}.querySelectorAll('button')).find(e => e.innerText === 'Rediger…')`);
    await browser.waitFor(nested);
    assert.match(await browser.evaluate(`${nested}.innerText`), /Ingen kildeverdi er godtatt/);
    assert.equal(await browser.evaluate(`${nested}.querySelector('input[value^="evidence:"]').checked`), false);
    for (const [width, height] of [[1280, 720], [1366, 768]]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await screenshot(browser, `m4-unaccepted-gml-${width}x${height}`);
    }
    await browser.evaluate(`${nested}.querySelector('input[value^="evidence:"]').click()`);
    await clickSourceControl(browser, 'Lagre', nested);
    await browser.waitFor(`!${nested}`);
    await openGroup(browser, 'captureTime', 'done');
    assert.match(await browser.evaluate(`${rowOf('waiting.jpg')}.innerText`), /Godtatt:.*14:40:00.*GML/);
    assert.doesNotMatch(await browser.evaluate(`${rowOf('waiting.jpg')}.innerText`), /ikke godtatt/);
    await pressKey(browser, 'Escape', KEYS.Escape);
    await browser.waitFor(`!${hub}`);
    await openExport(browser);
    await browser.evaluate(`${exportDialog}.querySelector('[data-export-advance]').click()`);
    await browser.waitFor(`${exportDialog}.dataset.exportPhase === 'ready'`);
    const warning = `${exportDialog}.querySelector('[data-diagnostic-code="capture-time-filename"]')`;
    await browser.waitFor(warning);
    await browser.evaluate(`${warning}.closest('details:not(.photo-export-diagnostic)')?.setAttribute('open', ''); ${warning}.open = true; ${warning}.scrollIntoView({ block: 'center' })`);
    assert.match(await browser.evaluate(`${warning}.innerText`), /3 bilder.*filnavnet.*ikke fra opptaksmetadata/);
    for (const [width, height] of [[1280, 720], [1366, 768]]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await browser.evaluate(`${warning}.scrollIntoView({ block: 'center' })`);
      await screenshot(browser, `m4-export-advisory-${width}x${height}`);
    }
    await closeExport(browser);
    const photoRow = `Array.from(document.querySelectorAll('.photo-workspace-list li[data-photo-id]')).find(e => e.innerText.includes('20261015_1433.jpg'))`;
    await browser.evaluate(`${photoRow}.querySelector('.photo-workspace-row').click()`);
    await browser.waitFor('document.querySelector(".photo-workspace-inspector-body")?.innerText.includes("20261015_1433.jpg")');
    await browser.evaluate('document.querySelector("[data-disclosure=capture-evidence]").open = true');
    assert.match(await browser.evaluate('document.querySelector(".photo-inspector-capture").innerText'), /uten sekunder/);
    assert.match(await browser.evaluate('document.querySelector("[data-disclosure=capture-evidence]").innerText'), /Tolket fra filnavn/);
    for (const [width, height] of [[1280, 720], [1366, 768]]) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await browser.evaluate('document.querySelector(".photo-inspector-capture").scrollIntoView({ block: "start" })');
      await screenshot(browser, `m4-inspector-${width}x${height}`);
    }
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});

test('estimated date without known dates: manual entry fills the whole layer including unplaced photos, and undo restores the empty state', { skip: !chromePath || !app, timeout: 180000 }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'photo-estimated-no-range-ui-'));
  const browser = await openTestChrome();
  try {
    const paths = await Promise.all(['missing-a.jpg', 'missing-b.jpg'].map(async (name) => {
      const file = path.join(directory, name);
      await writeFile(file, gpsJpeg({ noLocation: true }));
      return file;
    }));
    await openApp(browser, { width: 1366, height: 768 });
    await clickSourceControl(browser, 'Bilder', 'document');
    await browser.waitFor(importDialog);
    await addImportFiles(browser, paths);
    await createLayerWithoutPlacement(browser);
    await openHub(browser);
    await showTask(browser, 'captureTime');
    const form = `${panel('captureTime')}.querySelector('[data-estimated-dates]')`;
    const date = `${form}.querySelector('input[type=date]')`;
    assert.equal(await browser.evaluate(`${date}.value`), '');
    assert.equal(await browser.evaluate(`${form}.querySelector('button[type=submit]').disabled`), true);
    assert.match(await browser.evaluate(`${form}.innerText`), /For få kjente datoer til å foreslå en dato\./);
    await setValue(browser, date, '2026-04-01');
    await clickSourceControl(browser, 'Bruk valgt dato på 2 bilder', form);
    await browser.waitFor(`${form}.querySelector('[data-undo-estimated-dates]')`);
    assert.match(await browser.evaluate(`${form}.querySelector('[data-capture-result="estimate"] [role=status]').innerText`), /^Anslått dato 01\.04\.2026 er brukt på 2 bilder uten datobevis\./);
    await clickSourceControl(browser, 'Angre anslått dato', form);
    await browser.waitFor(`${form}.querySelector('button[type=submit]')`);
    assert.match(await browser.evaluate(`${form}.innerText`), /2 bilder uten opptaksdato i hele FOTO-laget/);
    assert.match(await browser.evaluate(`${form}.innerText`), /For få kjente datoer til å foreslå en dato\./);
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});

test('shared original: one row for time, one per placement for direction, each with the value from the source', { skip: !chromePath || !app, timeout: 180000 }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'photo-completion-shared-ui-'));
  const browser = await openTestChrome();
  try {
    const photo = path.join(directory, 'delt.jpg'), source = path.join(directory, 'delt.gmi');
    await writeFile(photo, gpsJpeg({ noLocation: true, captureTime: '2026:05:12 14:33:02', direction: 45, directionRef: 'T' }));
    await writeFile(source, Buffer.from(await gmiFile([
      { guid: '00000000-0000-4000-8000-000000000001', label: 'Kum A', tema: 'KUM', type: 'DFOT', hyperlink: 'h:1(link:"delt.jpg") ', xyz: '581930 6566000 1' },
      { guid: '00000000-0000-4000-8000-000000000002', label: 'Kum B', tema: 'KUM', type: 'DOVG', hyperlink: 'h:1(link:"delt.jpg") ', xyz: '582030 6566100 1' },
    ]).arrayBuffer()));
    await openApp(browser);
    await clickSourceControl(browser, 'Bilder', 'document');
    await browser.waitFor(importDialog);
    await addImportFiles(browser, [photo]);
    await createLayerWithoutPlacement(browser);
    await stagePhotoSource(browser, source, 'gmi');
    await savePhotoSource(browser, 'gmi');
    await applyPhotoSourcePositions(browser, 'gmi');
    await browser.waitFor('document.querySelectorAll(".photo-camera-marker").length === 2', 60000);

    await openHub(browser);
    await showTask(browser, 'direction');
    await openGroup(browser, 'direction', 'done');
    const rows = `Array.from(${panel('direction')}.querySelectorAll('[data-group="done"] [data-completion-row]'))`;
    assert.deepEqual(await browser.evaluate(`${rows}.map((item) => item.querySelector('small').innerText)`), [' · Plassering 1 av 2', ' · Plassering 2 av 2']);
    assert.match(await browser.evaluate(`${panel('direction')}.querySelector('[data-shared-original]').innerText`), /Det dokumenterer ikke separate kameraobservasjoner/);
    assert.deepEqual(await browser.evaluate(`Array.from(${panel('direction')}.querySelectorAll('[data-group="done"] [data-accepted-value]')).map((item) => item.innerText)`),
      ['Godtatt: 45° NØ · EXIF bilderetning (sann nord)', 'Godtatt: 45° NØ · EXIF bilderetning (sann nord)']);

    await showTask(browser, 'captureTime');
    assert.equal(await countOf(browser, 'captureTime', 'source'), '1', 'capture time belongs to the asset');
    await openGroup(browser, 'captureTime', 'done');
    await clickSourceControl(browser, 'Rediger…', rowOf('delt.jpg'));
    await browser.waitFor(nested);
    assert.match(await browser.evaluate(`${nested}.querySelector('footer').innerText`), /Gjelder alle 2 plasseringer av bildet/);
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});

test('private corpus through the hub: with no action at all, times and directions reach the Gemini package', { skip: !chromePath || !app || !corpus, timeout: 420000 }, async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'photo-completion-corpus-ui-'));
  const browser = await openTestChrome();
  try {
    const folder = path.join(path.dirname(corpus), 'Attachments');
    const names = (await readdir(folder)).filter((name) => /\.jpe?g$/i.test(name)).sort();
    const total = names.length;
    assert(total);
    await openApp(browser, { width: 1366, height: 768 });
    await clickSourceControl(browser, 'Bilder', 'document');
    await browser.waitFor(importDialog);
    await addImportFiles(browser, names.map((name) => path.join(folder, name)));
    await browser.waitFor(`document.querySelectorAll(".photo-collection-card img").length === ${total}`, 120000);
    await createLayerWithoutPlacement(browser);
    await retainGmlInWorkspace(browser, corpus);
    await applyPhotoSourcePositions(browser, 'gml');
    await browser.waitFor(`document.querySelectorAll(".photo-camera-marker").length === ${total}`, 60000);

    await openHub(browser);
    assert.equal(await statusLine(browser), 'Ingen opplysninger mangler for dette målet');
    assert.equal(await outstanding(browser, 'captureTime'), 'done');
    assert.equal(await outstanding(browser, 'direction'), 'done');
    await showTask(browser, 'captureTime');
    assert.equal(await countOf(browser, 'captureTime', 'source'), String(total));
    assert.equal(await browser.evaluate(`Boolean(${panel('captureTime')}.querySelector('[data-recommendation="capture-time-sources-differ"]'))`), false, 'no false conflicts');
    await screenshot(browser, '10-corpus-time');
    await showTask(browser, 'direction');
    assert.equal(await countOf(browser, 'direction', 'source'), String(total));
    assert.equal(await browser.evaluate(`Boolean(${panel('direction')}.querySelector('[data-completion-actions="map"]'))`), false, 'nothing is missing, so nothing is asked for');
    await screenshot(browser, '11-corpus-direction');
    await closeHub(browser);

    await openExport(browser);
    assert.equal(await selectedFormat(browser), 'gemini-legacy2019');
    await buildPreview(browser);
    const { gml, entries } = await downloadZip(browser, directory);
    const xml = strFromU8(entries[gml]);
    assertGeminiConventions(xml);
    const times = exportedTimes(xml);
    assert.equal(times.size, total);
    let matching = 0;
    for (const name of names) {
      const tags = await parse(await readFile(path.join(folder, name)), { tiff: false, ifd0: false, exif: ['DateTimeOriginal'], reviveValues: false, translateValues: false });
      if (times.get(name) === tags.DateTimeOriginal.trim().replace(/^(\d{4}):(\d{2}):(\d{2}) /, '$1-$2-$3T')) matching++;
    }
    assert.equal(matching, total, 'each exported time equals the JPEG clock, read independently of the app');
    assert.equal((xml.match(/<app:retningsverdi>0<\/app:retningsverdi>/g) || []).length, total, 'GML 0° is exported as the ordinary value it is');
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});
