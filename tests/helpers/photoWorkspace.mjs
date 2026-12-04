import { clickSourceControl } from './photoSourceWorkflow.mjs';

// Shared FOTO workspace interactions. Gestures use CDP mouse input so Leaflet and pointer events see a real drag.
export const editTarget = 'document.querySelector(".leaflet-photo-placement-pane .leaflet-marker-icon[data-edit-target]")';
export const editKnob = 'document.querySelector(".photo-edit-knob")';
export const commandBar = 'document.querySelector(".photo-edit-command-bar")';
// Direction arrows are their own markers in a pane below every photo. An arrow belongs to the photo marker with the same
// photo id (and FOTO layer); the edit target's arrow is marked like its marker. Returns the arrow SVG.
export const DIRECTION_PANE = '.leaflet-photo-directions-pane';
export const arrowOf = (marker) => `((m) => { if (!m) return null; const pane = document.querySelector('${DIRECTION_PANE}');
  const own = m.dataset.editTarget ? '[data-direction-edit-target]' : ':not([data-direction-edit-target])[data-direction-photo-id="' + CSS.escape(m.dataset.photoId) + '"]'
    + (m.dataset.layerId ? '[data-direction-layer-id="' + CSS.escape(m.dataset.layerId) + '"]' : '');
  return pane?.querySelector('.leaflet-marker-icon.photo-direction-marker' + own + ' .photo-direction-indicator') || null; })(${marker})`;
export const editArrow = arrowOf(editTarget);

export const openTool = (browser, label) => clickSourceControl(browser, label, 'document');
export const clickText = (browser, label, scope = 'document') => clickSourceControl(browser, label, scope);

export async function enterEditMode(browser) {
  await openTool(browser, 'Juster plassering og retning');
  await browser.waitFor(commandBar);
}

export async function selectPhotoRow(browser, photoId) {
  await browser.evaluate(`document.querySelector('.photo-workspace-list li[data-photo-id="${photoId}"] .photo-workspace-row').click()`);
  await browser.waitFor(`document.querySelector('.photo-workspace-list li[data-photo-id="${photoId}"] .photo-workspace-row')?.getAttribute('aria-pressed')==='true'`);
}

export const elementCentre = (browser, expression) => browser.evaluate(`(() => { const box=(${expression}).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()`);

export async function clickMap(browser, { offsetX = 0, offsetY = 0 } = {}) {
  await waitForStableMap(browser);
  const centre = await elementCentre(browser, 'document.querySelector(".leaflet-container")');
  const x = centre.x + offsetX;
  const y = centre.y + offsetY;
  await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
}

export async function mouseDrag(browser, from, to, { steps = 8, release = true } = {}) {
  await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y, button: 'none', buttons: 0 });
  await browser.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: from.x, y: from.y, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= steps; i++) {
    await browser.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps, button: 'left', buttons: 1 });
  }
  if (release) await browser.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', buttons: 0, clickCount: 1 });
}

// Selecting a photo pans the map to it; grabbing the marker mid-animation can press on empty map instead.
export async function waitForStableEditTarget(browser, timeoutMs = 5000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const stable = await browser.evaluate(`(async () => { const read = () => { const box = ${editTarget}?.getBoundingClientRect(); return box ? box.left + ',' + box.top : null; };
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      // Unchanged over several frames and ~200 ms: a pan requested by the last action may start a frame later.
      const first = read(); await frame(); await frame(); await new Promise((resolve) => setTimeout(resolve, 200)); await frame();
      return first !== null && first === read(); })()`);
    if (stable) return;
  }
  throw new Error('The selected marker kept moving');
}

// Leaflet selection pans and popup autoPan animate the map pane (0.25 s) and can still be running after a workspace
// transition. Marker rects and hit points read mid-pan are fractional and stale, so wait until the pane stops moving.
export async function waitForStableMap(browser, timeoutMs = 5000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const stable = await browser.evaluate(`(async () => { const read = () => document.querySelector('.leaflet-map-pane')?.style.transform ?? null;
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const first = read(); await frame(); await frame(); await new Promise((resolve) => setTimeout(resolve, 300)); await frame();
      return first !== null && first === read(); })()`);
    if (stable) return;
  }
  throw new Error('The map kept moving');
}

export async function dragSelectedMarker(browser, dx, dy, options) {
  await browser.waitFor(editTarget);
  await waitForStableEditTarget(browser);
  const from = await elementCentre(browser, editTarget);
  await mouseDrag(browser, from, { x: from.x + dx, y: from.y + dy }, options);
}

// Rotate with the knob to an absolute bearing (0° = up = north, clockwise).
export async function rotateSelected(browser, degrees, options) {
  await browser.waitFor(editKnob);
  const anchor = await elementCentre(browser, editTarget), knob = await elementCentre(browser, editKnob);
  const angle = degrees * Math.PI / 180;
  await mouseDrag(browser, knob, { x: anchor.x + 70 * Math.sin(angle), y: anchor.y - 70 * Math.cos(angle) }, options);
}

export async function pressKey(browser, key, { code = key, keyCode = 0, modifiers = 0 } = {}) {
  await browser.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, modifiers });
  await browser.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, modifiers });
}
export const KEYS = Object.freeze({ Escape: { code: 'Escape', keyCode: 27 }, Enter: { code: 'Enter', keyCode: 13 }, ArrowRight: { code: 'ArrowRight', keyCode: 39 },
  ArrowLeft: { code: 'ArrowLeft', keyCode: 37 }, ArrowUp: { code: 'ArrowUp', keyCode: 38 }, ArrowDown: { code: 'ArrowDown', keyCode: 40 }, Tab: { code: 'Tab', keyCode: 9 } });

export async function saveEdits(browser) {
  await clickText(browser, 'Lagre endringer');
  await browser.waitFor(`!${commandBar}`);
}

export async function discardEdits(browser) {
  await clickText(browser, 'Forkast endringer');
  await browser.waitFor('document.querySelector(".photo-edit-boundary[open]")');
  await clickText(browser, 'Forkast', 'document.querySelector(".photo-edit-boundary")');
  await browser.waitFor(`!${commandBar}`);
}
